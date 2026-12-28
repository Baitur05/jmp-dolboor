import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { isReviewOverdue } from "@/lib/domain/tasks";
import { localizedRedirect } from "@/lib/nav-server";
import { canDecideAppeal, canReviewSubmission, type Actor } from "@/lib/permissions";
import { getActor } from "@/lib/session";

/** Проверка роли на каждой странице админки (в дополнение к proxy). */
export async function requireStaffPage(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) return localizedRedirect("/login?next=%2Fadmin");
  if (actor.role !== "JURY" && actor.role !== "ADMIN") return localizedRedirect("/login?error=forbidden");
  return actor;
}

export async function requireAdminPage(): Promise<Actor> {
  const actor = await requireStaffPage();
  if (actor.role !== "ADMIN") return localizedRedirect("/admin?denied=1");
  return actor;
}

/**
 * Какие отчёты видит проверяющий: администратор — все; жюри — свои
 * категории и районы, кроме команд своей школы (конфликт интересов)
 * и отчётов, где его решение отменила апелляция.
 */
export function reviewScope(actor: Actor): Prisma.SubmissionWhereInput {
  if (actor.role === "ADMIN") return {};
  const and: Prisma.SubmissionWhereInput[] = [{ OR: [{ excludedReviewerId: null }, { excludedReviewerId: { not: actor.id } }] }];
  if (actor.schoolId) and.push({ team: { schoolId: { not: actor.schoolId } } });
  if (actor.juryCategoryIds.length) and.push({ task: { categoryId: { in: actor.juryCategoryIds } } });
  if (actor.juryDistrictIds.length) and.push({ team: { school: { districtId: { in: actor.juryDistrictIds } } } });
  return { AND: and };
}

export type QueueFilter = "pending" | "appeals" | "revision" | "done";

export async function getReviewQueue(actor: Actor, opts: { filter: QueueFilter; categoryId?: string; districtId?: string }) {
  const statusWhere: Record<QueueFilter, Prisma.SubmissionWhereInput> = {
    pending: { status: "PENDING" },
    appeals: { status: "REJECTED", appealStatus: "PENDING" },
    revision: { status: "NEEDS_REVISION" },
    done: { status: { in: ["ACCEPTED", "REJECTED"] } },
  };
  const where: Prisma.SubmissionWhereInput = {
    AND: [
      reviewScope(actor),
      statusWhere[opts.filter],
      opts.categoryId ? { task: { categoryId: opts.categoryId } } : {},
      opts.districtId ? { team: { school: { districtId: opts.districtId } } } : {},
    ],
  };
  const rows = await db.submission.findMany({
    where,
    orderBy: opts.filter === "done" ? { reviewedAt: "desc" } : { submittedAt: "asc" },
    take: 100,
    include: {
      task: { select: { titleKy: true, titleRu: true, points: true, category: { select: { nameKy: true, nameRu: true, color: true, icon: true } } } },
      team: { select: { name: true, logoUrl: true, school: { select: { name: true, district: { select: { nameKy: true, nameRu: true } } } } } },
      _count: { select: { files: true } },
    },
  });
  const now = new Date();
  return rows.map((r) => ({ ...r, overdue: r.status === "PENDING" && isReviewOverdue(r.submittedAt, now) }));
}

export async function getQueueCounts(actor: Actor) {
  const scope = reviewScope(actor);
  const [pending, appeals, revision] = await Promise.all([
    db.submission.count({ where: { AND: [scope, { status: "PENDING" }] } }),
    db.submission.count({ where: { AND: [scope, { status: "REJECTED", appealStatus: "PENDING" }] } }),
    db.submission.count({ where: { AND: [scope, { status: "NEEDS_REVISION" }] } }),
  ]);
  return { pending, appeals, revision };
}

export async function getReviewItem(actor: Actor, id: string) {
  const s = await db.submission.findUnique({
    where: { id },
    include: {
      task: { include: { category: true, level: true } },
      team: { include: { school: { include: { district: true } } } },
      author: { select: { name: true } },
      reviewer: { select: { name: true } },
      files: true,
      pointsEntries: { orderBy: { createdAt: "asc" }, include: { reversedBy: { select: { id: true } } } },
    },
  });
  if (!s) return null;
  const ref = {
    teamId: s.teamId,
    status: s.status,
    reviewerId: s.reviewerId,
    excludedReviewerId: s.excludedReviewerId,
    task: { categoryId: s.task.categoryId },
    team: { schoolId: s.team.schoolId, districtId: s.team.school.districtId },
  };
  // Администратор видит всё; жюри — только отчёты в своей зоне.
  if (!canReviewSubmission(actor, ref)) return null;

  // Дубликаты: те же фото (sha256) в других отчётах
  const hashes = s.files.map((f) => f.sha256);
  const dupFiles = hashes.length
    ? await db.submissionFile.findMany({
        where: { sha256: { in: hashes }, submissionId: { not: s.id } },
        select: { sha256: true, submission: { select: {
              id: true, teamId: true, status: true, excludedReviewerId: true,
              team: { select: { name: true, schoolId: true, school: { select: { districtId: true } } } },
              task: { select: { titleKy: true, titleRu: true, categoryId: true } },
            },
          },
        },
      })
    : [];
  const duplicates = new Map<string, { id: string; team: string; taskKy: string; taskRu: string; canOpen: boolean }[]>();
  for (const d of dupFiles) {
    const list = duplicates.get(d.sha256) ?? [];
    if (!list.some((x) => x.id === d.submission.id)) {
      const x = d.submission;
      // Отчёт вне зоны жюри открыть нельзя — ссылка вела бы на 404
      const canOpen = canReviewSubmission(actor, { ...x, team: { schoolId: x.team.schoolId, districtId: x.team.school.districtId } });
      list.push({ id: x.id, team: x.team.name, taskKy: x.task.titleKy, taskRu: x.task.titleRu, canOpen });
    }
    duplicates.set(d.sha256, list);
  }

  const [history, acceptedBefore, season] = await Promise.all([
    db.auditLog.findMany({
      where: { entity: "Submission", entityId: s.id },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true } } },
    }),
    db.submission.count({ where: { taskId: s.taskId, status: "ACCEPTED", id: { not: s.id } } }),
    db.season.findUnique({ where: { id: s.task.seasonId }, select: { speedBonus: true } }),
  ]);

  return {
    s,
    duplicates,
    history,
    acceptedBefore,
    speedBonus: season?.speedBonus ?? false,
    overdue: s.status === "PENDING" && isReviewOverdue(s.submittedAt),
    canAppeal: canDecideAppeal(actor, ref),
  };
}
