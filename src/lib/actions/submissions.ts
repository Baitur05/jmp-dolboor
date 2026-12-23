"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { submissionAvailability } from "@/lib/domain/tasks";
import {
  canAppeal,
  canReviseReport,
  canSubmitReport,
  canWithdrawReport,
  type Actor,
  type TeamRef,
} from "@/lib/permissions";
import { cleanText, cleanUrl } from "@/lib/sanitize";
import { AuthError, requireRole } from "@/lib/session";
import { removeUnusedFiles, uploadsAvailable } from "@/lib/services/uploads";
import { storage } from "@/lib/storage";
import { serializable } from "@/lib/tx";
import { MAX_PHOTOS, uploadedFileSchema, verifyUpload } from "@/lib/uploads";

export type SubmissionError =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID"
  | "TEXT_REQUIRED"
  | "TEXT_TOO_LONG"
  | "PHOTOS_REQUIRED"
  | "TOO_MANY_PHOTOS"
  | "VIDEO_REQUIRED"
  | "BAD_VIDEO_URL"
  | "BAD_FILE"
  | "NOT_PUBLISHED"
  | "NOT_STARTED"
  | "DEADLINE_PASSED"
  | "AUDIENCE"
  | "LIMIT_REACHED"
  | "WRONG_STATUS"
  | "APPEAL_USED";

export type SubmissionResult =
  { ok: true; id: string } | { ok: false; error: SubmissionError };

const reportSchema = z.object({
  text: z.string().max(4000),
  videoUrl: z.string().max(500).optional().nullable(),
  allowPublic: z.boolean(),
  files: z.array(uploadedFileSchema).max(MAX_PHOTOS),
  /** При редактировании — id уже сохранённых файлов, которые нужно оставить. */
  keepFileIds: z.array(z.string().max(40)).max(MAX_PHOTOS).optional(),
});
export type ReportInput = z.infer<typeof reportSchema>;

type TeamCtx = {
  actor: Actor;
  team: TeamRef & { schoolType: "SCHOOL" | "PARLIAMENT" };
};

/** Участник команды + актуальные данные команды из БД. */
async function requireTeamActor(): Promise<TeamCtx> {
  const actor = await requireRole("MEMBER", "CAPTAIN");
  if (!actor.teamId) throw new AuthError("FORBIDDEN");
  const t = await db.team.findUnique({
    where: { id: actor.teamId },
    include: { school: { select: { districtId: true, type: true } } },
  });
  if (!t) throw new AuthError("FORBIDDEN");
  return {
    actor,
    team: {
      id: t.id,
      schoolId: t.schoolId,
      districtId: t.school.districtId,
      captainId: t.captainId,
      membersCanSubmit: t.membersCanSubmit,
      status: t.status,
      schoolType: t.school.type,
    },
  };
}

function authFail(e: unknown): SubmissionResult {
  if (e instanceof AuthError) return { ok: false, error: e.code };
  throw e;
}

type TaskReq = {
  requireText: boolean;
  requirePhoto: boolean;
  requireVideo: boolean;
  minPhotos: number;
};

/** Проверка содержимого отчёта по требованиям задания. */
function validateReport(
  input: ReportInput,
  task: TaskReq,
  userId: string,
):
  | { ok: true; text: string; videoUrl: string | null }
  | { ok: false; error: SubmissionError } {
  const text = cleanText(input.text);
  if (text.length > 2000) return { ok: false, error: "TEXT_TOO_LONG" };
  if (task.requireText && text.length < 10)
    return { ok: false, error: "TEXT_REQUIRED" };
  if (task.requirePhoto && input.files.length < Math.max(1, task.minPhotos))
    return { ok: false, error: "PHOTOS_REQUIRED" };
  if (input.files.length > MAX_PHOTOS)
    return { ok: false, error: "TOO_MANY_PHOTOS" };
  const rawVideo = input.videoUrl?.trim() || null;
  const videoUrl = cleanUrl(rawVideo);
  if (rawVideo && !videoUrl) return { ok: false, error: "BAD_VIDEO_URL" };
  if (task.requireVideo && !videoUrl)
    return { ok: false, error: "VIDEO_REQUIRED" };
  for (const f of input.files)
    if (!verifyUpload(f, userId)) return { ok: false, error: "BAD_FILE" };
  const unique = new Set(input.files.map((f) => f.sha256));
  if (unique.size !== input.files.length)
    return { ok: false, error: "BAD_FILE" };
  return { ok: true, text, videoUrl };
}

const ACTIVE_STATUSES = ["PENDING", "NEEDS_REVISION", "ACCEPTED"] as const;

export async function createSubmission(
  taskId: string,
  raw: ReportInput,
): Promise<SubmissionResult> {
  let ctx: TeamCtx;
  try {
    ctx = await requireTeamActor();
  } catch (e) {
    return authFail(e);
  }
  const { actor, team } = ctx;
  if (!canSubmitReport(actor, team)) return { ok: false, error: "FORBIDDEN" };

  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success || typeof taskId !== "string")
    return { ok: false, error: "INVALID" };

  const task = await db.task.findUnique({ where: { id: taskId } });
  if (!task) return { ok: false, error: "NOT_FOUND" };

  const checked = validateReport(parsed.data, task, actor.id);
  if (!checked.ok) return checked;
  if (!(await uploadsAvailable(db, parsed.data.files.map((f) => f.key))))
    return { ok: false, error: "BAD_FILE" };

  try {
    // Счётчик и создание в одной serializable-транзакции — нельзя обойти лимит двойным кликом.
    // При конфликте транзакция повторяется и второй запрос получает LIMIT_REACHED.
    const id = await serializable(db, async (tx) => {
      const active = await tx.submission.count({
        where: {
          taskId,
          teamId: team.id,
          status: { in: [...ACTIVE_STATUSES] },
        },
      });
      const availability = submissionAvailability(task, team, active);
      if (availability !== "OK") throw new AvailabilityError(availability);
      const sub = await tx.submission.create({
        data: {
          taskId,
          teamId: team.id,
          authorId: actor.id,
          text: checked.text,
          videoUrl: checked.videoUrl,
          allowPublic: parsed.data.allowPublic,
          files: {
            create: parsed.data.files.map((f) => ({
              url: f.url,
              storageKey: f.key,
              sha256: f.sha256,
              sizeBytes: f.size,
            })),
          },
        },
      });
      await audit(tx, {
        userId: actor.id,
        action: "submission.create",
        entity: "Submission",
        entityId: sub.id,
        after: {
          status: sub.status,
          taskId,
          teamId: team.id,
          files: parsed.data.files.length,
        },
      });
      return sub.id;
    });
    revalidatePath("/[locale]/cabinet", "layout");
    return { ok: true, id };
  } catch (e) {
    if (e instanceof AvailabilityError) return { ok: false, error: e.reason };
    throw e;
  }
}

class AvailabilityError extends Error {
  constructor(
    public reason: Exclude<ReturnType<typeof submissionAvailability>, "OK">,
  ) {
    super(reason);
  }
}

/**
 * Редактирование: PENDING — капитан (до проверки);
 * NEEDS_REVISION — команда дополняет и отправляет снова (статус → PENDING).
 */
export async function updateSubmission(
  id: string,
  raw: ReportInput,
): Promise<SubmissionResult> {
  let ctx: TeamCtx;
  try {
    ctx = await requireTeamActor();
  } catch (e) {
    return authFail(e);
  }
  const { actor, team } = ctx;
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "INVALID" };

  const sub = await db.submission.findUnique({
    where: { id },
    include: { task: true, files: true },
  });
  if (!sub || sub.teamId !== team.id) return { ok: false, error: "NOT_FOUND" };

  const allowed =
    (sub.status === "PENDING" && canWithdrawReport(actor, team, sub)) ||
    (sub.status === "NEEDS_REVISION" && canReviseReport(actor, team, sub));
  if (!allowed)
    return {
      ok: false,
      error:
        sub.status === "PENDING" || sub.status === "NEEDS_REVISION"
          ? "FORBIDDEN"
          : "WRONG_STATUS",
    };

  // Для DEADLINE: дополнение после срока не принимаем (если admin не продлил срок)
  if (
    sub.task.kind === "DEADLINE" &&
    sub.task.endsAt &&
    sub.task.endsAt < new Date()
  ) {
    return { ok: false, error: "DEADLINE_PASSED" };
  }

  const keptIds = new Set(
    (parsed.data.keepFileIds ?? []).filter((fid) =>
      sub.files.some((f) => f.id === fid),
    ),
  );
  const keptSha = new Set(
    sub.files.filter((f) => keptIds.has(f.id)).map((f) => f.sha256),
  );
  const fresh = parsed.data.files.filter((f) => !keptSha.has(f.sha256));
  const checked = validateReport(
    { ...parsed.data, files: fresh },
    { ...sub.task, requirePhoto: false },
    actor.id,
  );
  if (!checked.ok) return checked;
  const totalFiles = keptIds.size + fresh.length;
  if (sub.task.requirePhoto && totalFiles < Math.max(1, sub.task.minPhotos))
    return { ok: false, error: "PHOTOS_REQUIRED" };
  if (totalFiles > MAX_PHOTOS) return { ok: false, error: "TOO_MANY_PHOTOS" };
  if (!(await uploadsAvailable(db, fresh.map((f) => f.key))))
    return { ok: false, error: "BAD_FILE" };

  const saved = await db.$transaction(async (tx) => {
    // Захватываем отчёт, только если статус прежний: жюри могло решить раньше нас
    const { count } = await tx.submission.updateMany({
      where: { id, status: sub.status },
      data: { status: "PENDING" },
    });
    if (count === 0) return false;
    await tx.submissionFile.deleteMany({
      where: { submissionId: id, id: { notIn: [...keptIds] } },
    });
    const updated = await tx.submission.update({
      where: { id },
      data: {
        text: checked.text,
        videoUrl: checked.videoUrl,
        allowPublic: parsed.data.allowPublic,
        status: "PENDING",
        ...(sub.status === "NEEDS_REVISION"
          ? { submittedAt: new Date(), reviewedAt: null, reviewerId: null }
          : {}),
        files: {
          create: fresh.map((f) => ({
            url: f.url,
            storageKey: f.key,
            sha256: f.sha256,
            sizeBytes: f.size,
          })),
        },
      },
    });
    await audit(tx, {
      userId: actor.id,
      action:
        sub.status === "NEEDS_REVISION"
          ? "submission.resubmit"
          : "submission.edit",
      entity: "Submission",
      entityId: id,
      before: { status: sub.status, text: sub.text, files: sub.files.length },
      after: { status: updated.status, text: updated.text, files: totalFiles },
    });
    return true;
  });
  if (!saved) return { ok: false, error: "WRONG_STATUS" };
  const dropped = sub.files
    .filter((f) => !keptIds.has(f.id))
    .map((f) => f.storageKey);
  if (dropped.length)
    after(() =>
      removeUnusedFiles(db, storage(), dropped).catch((e) =>
        console.error("report files cleanup", e),
      ),
    );
  revalidatePath("/[locale]/cabinet", "layout");
  return { ok: true, id };
}

export async function withdrawSubmission(
  id: string,
): Promise<SubmissionResult> {
  let ctx: TeamCtx;
  try {
    ctx = await requireTeamActor();
  } catch (e) {
    return authFail(e);
  }
  const { actor, team } = ctx;
  const sub = await db.submission.findUnique({ where: { id } });
  if (!sub || sub.teamId !== team.id) return { ok: false, error: "NOT_FOUND" };
  if (!canWithdrawReport(actor, team, sub))
    return {
      ok: false,
      error: sub.status === "PENDING" ? "FORBIDDEN" : "WRONG_STATUS",
    };
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.submission.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "WITHDRAWN" },
    });
    if (count === 0) return false;
    await audit(tx, {
      userId: actor.id,
      action: "submission.withdraw",
      entity: "Submission",
      entityId: id,
      before: { status: "PENDING" },
      after: { status: "WITHDRAWN" },
    });
    return true;
  });
  if (!done) return { ok: false, error: "WRONG_STATUS" };
  revalidatePath("/[locale]/cabinet", "layout");
  return { ok: true, id };
}

const appealSchema = z.string().trim().min(10).max(1000);

/** REJECTED → одна апелляция к admin. */
export async function appealSubmission(
  id: string,
  text: string,
): Promise<SubmissionResult> {
  let ctx: TeamCtx;
  try {
    ctx = await requireTeamActor();
  } catch (e) {
    return authFail(e);
  }
  const { actor, team } = ctx;
  const parsed = appealSchema.safeParse(text);
  if (!parsed.success) return { ok: false, error: "TEXT_REQUIRED" };
  const sub = await db.submission.findUnique({ where: { id } });
  if (!sub || sub.teamId !== team.id) return { ok: false, error: "NOT_FOUND" };
  if (sub.appealUsed) return { ok: false, error: "APPEAL_USED" };
  if (!canAppeal(actor, team, sub))
    return {
      ok: false,
      error: sub.status === "REJECTED" ? "FORBIDDEN" : "WRONG_STATUS",
    };
  const sent = await db.$transaction(async (tx) => {
    const { count } = await tx.submission.updateMany({
      where: { id, appealUsed: false, status: "REJECTED" },
      data: {
        appealUsed: true,
        appealStatus: "PENDING",
        appealText: cleanText(parsed.data),
      },
    });
    if (count === 0) return false;
    await audit(tx, {
      userId: actor.id,
      action: "submission.appeal",
      entity: "Submission",
      entityId: id,
      before: { appealStatus: sub.appealStatus },
      after: { appealStatus: "PENDING" },
    });
    return true;
  });
  if (!sent) return { ok: false, error: "APPEAL_USED" };
  revalidatePath("/[locale]/cabinet", "layout");
  return { ok: true, id };
}
