import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { badgeProgress } from "@/lib/domain/badges";
import { submissionAvailability } from "@/lib/domain/tasks";
import { badgeStats } from "@/lib/services/badges";
import type { Actor, TeamRef } from "@/lib/permissions";
import { localizedRedirect } from "@/lib/nav-server";
import { getActor } from "@/lib/session";
import { getActiveSeasonRaw, getLiveRating } from "./rating";

export type CabinetCtx = {
  actor: Actor;
  team: TeamRef & {
    name: string;
    motto: string | null;
    logoUrl: string | null;
    schoolName: string;
    schoolType: "SCHOOL" | "PARLIAMENT";
  };
};

/** Для страниц кабинета: участник команды, иначе — на вход. */
export const requireCabinet = cache(async (): Promise<CabinetCtx> => {
  const actor = await getActor();
  if (!actor) return localizedRedirect("/login?next=/cabinet");
  if (!actor.teamId || (actor.role !== "MEMBER" && actor.role !== "CAPTAIN")) return localizedRedirect("/login?error=forbidden");
  const t = await db.team.findUnique({
    where: { id: actor.teamId },
    include: { school: { select: { name: true, type: true, districtId: true } } },
  });
  if (!t) return localizedRedirect("/login?error=forbidden");
  return {
    actor,
    team: {
      id: t.id,
      name: t.name,
      motto: t.motto,
      logoUrl: t.logoUrl,
      schoolId: t.schoolId,
      schoolName: t.school.name,
      schoolType: t.school.type,
      districtId: t.school.districtId,
      captainId: t.captainId,
      membersCanSubmit: t.membersCanSubmit,
      status: t.status,
    },
  };
});

export async function getCabinetOverview(ctx: CabinetCtx) {
  const rating = await getLiveRating(); // кабинет видит актуальный рейтинг (правило 7)
  const idx = rating.findIndex((r) => r.team.id === ctx.team.id);
  const row = rating[idx];
  const district = rating.filter((r) => r.team.districtId === ctx.team.districtId);
  const districtPlace = district.findIndex((r) => r.team.id === ctx.team.id) + 1;

  const [counts, recent, tasks, badges] = await Promise.all([
    db.submission.groupBy({ by: ["status"], where: { teamId: ctx.team.id }, _count: true }),
    db.submission.findMany({
      where: { teamId: ctx.team.id, status: { not: "WITHDRAWN" } },
      orderBy: { submittedAt: "desc" },
      take: 5,
      include: { task: { select: { id: true, titleKy: true, titleRu: true } } },
    }),
    getCabinetTasks(ctx),
    getTeamBadges(ctx.team.id),
  ]);
  const now = new Date();
  const nearest = tasks
    .filter((t) => t.kind === "DEADLINE" && t.availability === "OK" && t.endsAt && t.endsAt > now)
    .sort((a, b) => a.endsAt!.getTime() - b.endsAt!.getTime())[0];

  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count])) as Record<string, number>;
  return {
    points: row?.points ?? 0,
    place: row?.rank ?? null,
    total: rating.length,
    districtPlace: districtPlace || null,
    districtTotal: district.length,
    pending: byStatus.PENDING ?? 0,
    needsRevision: byStatus.NEEDS_REVISION ?? 0,
    recent,
    nearest: nearest ?? null,
    badges,
  };
}

/** Все значки конкурса: полученные — с датой, остальные — с прогрессом. */
export async function getTeamBadges(teamId: string) {
  const [all, held, stats] = await Promise.all([
    db.badge.findMany({ orderBy: { code: "asc" } }),
    db.teamBadge.findMany({ where: { teamId } }),
    badgeStats(db, teamId),
  ]);
  const heldAt = new Map(held.map((h) => [h.badgeId, h.awardedAt]));
  return all
    .map((b) => ({
      ...b,
      awardedAt: heldAt.get(b.id) ?? null,
      progress: badgeProgress(b.code, stats),
    }))
    .sort((a, b) => Number(!!b.awardedAt) - Number(!!a.awardedAt));
}

/** Задания активного сезона с признаком доступности для команды. */
export async function getCabinetTasks(ctx: CabinetCtx) {
  const season = await getActiveSeasonRaw();
  if (!season) return [];
  const tasks = await db.task.findMany({
    where: { seasonId: season.id, status: { in: ["PUBLISHED", "FINISHED"] } },
    include: {
      category: { select: { id: true, nameKy: true, nameRu: true, icon: true, color: true } },
      level: { select: { id: true, nameKy: true, nameRu: true } },
      submissions: { where: { teamId: ctx.team.id }, select: { id: true, status: true } },
      _count: { select: { submissions: { where: { status: "ACCEPTED" } } } },
    },
    orderBy: [{ endsAt: "asc" }, { createdAt: "desc" }],
  });
  const now = new Date();
  return tasks.map((t) => {
    const active = t.submissions.filter((s) => s.status === "PENDING" || s.status === "NEEDS_REVISION" || s.status === "ACCEPTED").length;
    return {
      ...t,
      availability: submissionAvailability(t, ctx.team, active, now),
      accepted: t.submissions.filter((s) => s.status === "ACCEPTED").length,
      inReview: t.submissions.filter((s) => s.status === "PENDING").length,
    };
  });
}

export async function getTeamPointsHistory(teamId: string) {
  const season = await getActiveSeasonRaw();
  if (!season) return [];
  return db.pointsEntry.findMany({
    where: { teamId, seasonId: season.id },
    orderBy: { createdAt: "desc" },
    include: {
      submission: { select: { task: { select: { titleKy: true, titleRu: true } } } },
      reverses: { select: { reason: true } },
    },
  });
}
