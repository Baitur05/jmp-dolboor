/**
 * Проверка отчётов и начисление баллов — работа с БД.
 * Функции принимают клиент Prisma параметром, поэтому их можно
 * проверить интеграционными тестами на тестовой базе.
 *
 * Правило 1: баллы пишутся в той же транзакции, что и смена статуса.
 * Правило 4: отмена — только обратной записью.
 * Каждое изменение статуса и баллов пишется в AuditLog.
 */
import { audit } from "@/lib/audit";
import type { Db, Tx } from "@/lib/db";
import {
  planReversal,
  planReview,
  type ReviewDecision,
} from "@/lib/domain/points";
import {
  canDecideAppeal,
  canReviewSubmission,
  type Actor,
} from "@/lib/permissions";
import { syncBadges } from "@/lib/services/badges";
import { isWriteConflict, serializable } from "@/lib/tx";

export type ServiceError =
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "WRONG_STATUS"
  | "COMMENT_REQUIRED"
  | "POINTS_OUT_OF_RANGE"
  | "REASON_REQUIRED"
  | "ALREADY_REVERSED"
  | "IS_REVERSAL"
  | "NO_SEASON"
  | "CONFLICT";

export type ServiceResult<T = object> =
  ({ ok: true } & T) | { ok: false; error: ServiceError };

class Abort extends Error {
  constructor(public code: ServiceError) {
    super(code);
  }
}

async function run<T extends object>(
  client: Db,
  fn: (tx: Tx) => Promise<T>,
): Promise<ServiceResult<T>> {
  try {
    const value = await serializable(client, fn);
    return { ok: true, ...value };
  } catch (e) {
    if (e instanceof Abort) return { ok: false, error: e.code };
    if (isWriteConflict(e)) return { ok: false, error: "CONFLICT" };
    throw e;
  }
}

async function loadSubmission(tx: Tx, id: string) {
  const s = await tx.submission.findUnique({
    where: { id },
    include: {
      task: {
        select: {
          id: true,
          titleKy: true,
          titleRu: true,
          points: true,
          categoryId: true,
          seasonId: true,
          season: true,
        },
      },
      team: {
        select: {
          id: true,
          schoolId: true,
          school: { select: { districtId: true } },
        },
      },
    },
  });
  if (!s) throw new Abort("NOT_FOUND");
  const ref = {
    teamId: s.teamId,
    status: s.status,
    reviewerId: s.reviewerId,
    excludedReviewerId: s.excludedReviewerId,
    task: { categoryId: s.task.categoryId },
    team: { schoolId: s.team.schoolId, districtId: s.team.school.districtId },
  };
  return { s, ref };
}

/** Меняет статус, только если он всё ещё прежний: защита от двойной проверки. */
async function transition(
  tx: Tx,
  id: string,
  from: string,
  data: Parameters<Tx["submission"]["update"]>[0]["data"],
) {
  const r = await tx.submission.updateMany({
    where: { id, status: from as never },
    data,
  });
  if (r.count !== 1) throw new Abort("WRONG_STATUS");
}

export type ReviewInput = {
  submissionId: string;
  decision: ReviewDecision;
  awardedPoints?: number | null;
  comment?: string | null;
};

export async function reviewSubmission(
  client: Db,
  actor: Actor,
  input: ReviewInput,
  now = new Date(),
) {
  return run(client, async (tx) => {
    const { s, ref } = await loadSubmission(tx, input.submissionId);
    if (!canReviewSubmission(actor, ref)) throw new Abort("FORBIDDEN");
    if (s.status !== "PENDING") throw new Abort("WRONG_STATUS");

    // Слоты бонуса за скорость: сколько отчётов по заданию уже принято.
    const acceptedBefore = await tx.submission.count({
      where: { taskId: s.taskId, status: "ACCEPTED", id: { not: s.id } },
    });
    const plan = planReview({
      decision: input.decision,
      maxPoints: s.task.points,
      awardedPoints: input.awardedPoints,
      comment: input.comment,
      acceptedBefore,
      speedBonusEnabled: s.task.season.speedBonus,
    });
    if (!plan.ok) throw new Abort(plan.error);

    await transition(tx, s.id, "PENDING", {
      status: plan.status,
      awardedPoints: plan.awardedPoints,
      reviewComment: plan.comment,
      reviewerId: actor.id,
      reviewedAt: now,
    });
    for (const e of plan.entries) {
      await tx.pointsEntry.create({
        data: {
          teamId: s.teamId,
          seasonId: s.task.seasonId,
          submissionId: s.id,
          amount: e.amount,
          reason: e.reason,
          createdById: actor.id,
          createdAt: now,
        },
      });
    }
    const total = plan.entries.reduce((sum, e) => sum + e.amount, 0);
    await tx.notification.create({
      data: {
        teamId: s.teamId,
        kind: "review",
        payload: {
          submissionId: s.id,
          taskKy: s.task.titleKy,
          taskRu: s.task.titleRu,
          status: plan.status,
          points: total || undefined,
        },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action: "submission.review",
      entity: "Submission",
      entityId: s.id,
      before: { status: s.status },
      after: {
        status: plan.status,
        awardedPoints: plan.awardedPoints,
        comment: plan.comment,
        entries: plan.entries,
      },
    });
    const badges =
      plan.status === "ACCEPTED"
        ? await syncBadges(tx, s.teamId, actor.id)
        : { award: [], revoke: [] };
    return { status: plan.status, total, teamId: s.teamId, badges };
  });
}

/**
 * Отмена принятия (только администратор): обратные записи для всех баллов
 * отчёта, отчёт возвращается на проверку.
 */
export async function reopenSubmission(
  client: Db,
  actor: Actor,
  input: { submissionId: string; reason: string },
) {
  return run(client, async (tx) => {
    if (actor.role !== "ADMIN") throw new Abort("FORBIDDEN");
    const reason = input.reason.trim();
    if (reason.length < 5) throw new Abort("REASON_REQUIRED");
    const { s } = await loadSubmission(tx, input.submissionId);
    if (s.status !== "ACCEPTED") throw new Abort("WRONG_STATUS");

    const entries = await tx.pointsEntry.findMany({
      where: { submissionId: s.id, reversesId: null, reversedBy: { is: null } },
      include: { reversedBy: { select: { id: true } } },
    });
    for (const e of entries) {
      const r = planReversal(e, reason);
      if (!r.ok) throw new Abort(r.error);
      await tx.pointsEntry.create({
        data: {
          teamId: e.teamId,
          seasonId: e.seasonId,
          submissionId: s.id,
          amount: r.amount,
          reason: r.reason,
          reversesId: r.reversesId,
          createdById: actor.id,
        },
      });
    }
    await transition(tx, s.id, "ACCEPTED", {
      status: "PENDING",
      awardedPoints: null,
      reviewedAt: null,
      reviewerId: null,
    });
    const removed = entries.reduce((sum, e) => sum + e.amount, 0);
    await tx.notification.create({
      data: {
        teamId: s.teamId,
        kind: "manual",
        payload: { amount: -removed, reason },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action: "submission.reopen",
      entity: "Submission",
      entityId: s.id,
      before: { status: "ACCEPTED", awardedPoints: s.awardedPoints },
      after: { status: "PENDING", reversed: entries.map((e) => e.id), reason },
    });
    const badges = await syncBadges(tx, s.teamId, actor.id);
    return { teamId: s.teamId, badges };
  });
}

/** Апелляция: удовлетворить — отчёт снова на проверке; отклонить — остаётся отклонённым. */
export async function decideAppeal(
  client: Db,
  actor: Actor,
  input: { submissionId: string; grant: boolean; comment: string },
) {
  return run(client, async (tx) => {
    const { s, ref } = await loadSubmission(tx, input.submissionId);
    if (!canDecideAppeal(actor, ref)) throw new Abort("FORBIDDEN");
    if (s.status !== "REJECTED" || s.appealStatus !== "PENDING")
      throw new Abort("WRONG_STATUS");
    const comment = input.comment.trim();
    if (!comment) throw new Abort("COMMENT_REQUIRED");
    const appealStatus = input.grant ? "GRANTED" : "DENIED";
    await transition(tx, s.id, "REJECTED", {
      appealStatus,
      reviewComment: comment,
      ...(input.grant
        ? { status: "PENDING", reviewerId: null, reviewedAt: null, excludedReviewerId: s.reviewerId }
        : {}),
    });
    await tx.notification.create({
      data: {
        teamId: s.teamId,
        kind: "appeal",
        payload: {
          submissionId: s.id,
          taskKy: s.task.titleKy,
          taskRu: s.task.titleRu,
          status: appealStatus,
        },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action: "submission.appealDecision",
      entity: "Submission",
      entityId: s.id,
      before: { status: s.status, appealStatus: s.appealStatus },
      after: {
        status: input.grant ? "PENDING" : "REJECTED",
        appealStatus,
        comment,
      },
    });
    return { teamId: s.teamId };
  });
}

/** Правило 3: ручное начисление или снятие — только администратор и только с причиной. */
export async function adjustPoints(
  client: Db,
  actor: Actor,
  input: { teamId: string; amount: number; reason: string },
) {
  return run(client, async (tx) => {
    if (actor.role !== "ADMIN") throw new Abort("FORBIDDEN");
    const reason = input.reason.trim();
    if (reason.length < 5) throw new Abort("REASON_REQUIRED");
    if (
      !Number.isInteger(input.amount) ||
      input.amount === 0 ||
      Math.abs(input.amount) > 10000
    )
      throw new Abort("POINTS_OUT_OF_RANGE");
    const team = await tx.team.findUnique({
      where: { id: input.teamId },
      select: { id: true },
    });
    if (!team) throw new Abort("NOT_FOUND");
    const season = await tx.season.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { startsAt: "desc" },
    });
    if (!season) throw new Abort("NO_SEASON");
    const entry = await tx.pointsEntry.create({
      data: {
        teamId: team.id,
        seasonId: season.id,
        amount: input.amount,
        reason,
        createdById: actor.id,
      },
    });
    await tx.notification.create({
      data: {
        teamId: team.id,
        kind: "manual",
        payload: { amount: input.amount, reason },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action: "points.adjust",
      entity: "PointsEntry",
      entityId: entry.id,
      after: { teamId: team.id, amount: input.amount, reason },
    });
    return { entryId: entry.id, teamId: team.id };
  });
}

/** Правило 4: отмена записи — обратной записью с причиной. */
export async function reverseEntry(
  client: Db,
  actor: Actor,
  input: { entryId: string; reason: string },
) {
  return run(client, async (tx) => {
    if (actor.role !== "ADMIN") throw new Abort("FORBIDDEN");
    const entry = await tx.pointsEntry.findUnique({
      where: { id: input.entryId },
      include: { reversedBy: { select: { id: true } } },
    });
    if (!entry) throw new Abort("NOT_FOUND");
    const r = planReversal(entry, input.reason);
    if (!r.ok) throw new Abort(r.error);
    const reversal = await tx.pointsEntry.create({
      data: {
        teamId: entry.teamId,
        seasonId: entry.seasonId,
        submissionId: entry.submissionId,
        amount: r.amount,
        reason: r.reason,
        reversesId: r.reversesId,
        createdById: actor.id,
      },
    });
    await tx.notification.create({
      data: {
        teamId: entry.teamId,
        kind: "manual",
        payload: { amount: r.amount, reason: r.reason },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action: "points.reverse",
      entity: "PointsEntry",
      entityId: entry.id,
      before: { amount: entry.amount, reason: entry.reason },
      after: { reversalId: reversal.id, amount: r.amount, reason: r.reason },
    });
    // Снятый бонус за скорость может снять и значок «Быстрые»
    const badges = await syncBadges(tx, entry.teamId, actor.id);
    return { reversalId: reversal.id, teamId: entry.teamId, badges };
  });
}
