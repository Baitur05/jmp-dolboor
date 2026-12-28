import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { getActiveSeasonRaw, getPublicRating, TAGS } from "./rating";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export const getHomeStats = unstable_cache(
  async () => {
    const season = await getActiveSeasonRaw();
    if (!season) return { teams: 0, completed: 0, points: 0 };
    const asOf = season.ratingFrozenFrom ?? undefined;
    const [teams, completed, points] = await Promise.all([
      db.team.count({ where: { status: "ACTIVE" } }),
      db.submission.count({
        where: { status: "ACCEPTED", task: { seasonId: season.id }, ...(asOf ? { reviewedAt: { lte: asOf } } : {}) },
      }),
      db.pointsEntry.aggregate({
        _sum: { amount: true },
        where: { seasonId: season.id, ...(asOf ? { createdAt: { lte: asOf } } : {}) },
      }),
    ]);
    return { teams, completed, points: points._sum.amount ?? 0 };
  },
  ["home-stats"],
  { tags: [TAGS.rating], revalidate: 3600 },
);

export type DistrictRow = { id: string; nameKy: string; nameRu: string; points: number; teams: number };

export async function getDistrictRating(): Promise<DistrictRow[]> {
  const [{ rows }, districts] = await Promise.all([
    getPublicRating(),
    getDistricts(),
  ]);
  const map = new Map<string, DistrictRow>(districts.map((d) => [d.id, { ...d, points: 0, teams: 0 }]));
  for (const r of rows) {
    const d = map.get(r.team.districtId);
    if (d) {
      d.points += r.points;
      d.teams += 1;
    }
  }
  return [...map.values()].sort((a, b) => b.points - a.points || a.nameRu.localeCompare(b.nameRu));
}

export const getDistricts = unstable_cache(
  async () => db.district.findMany({ orderBy: { order: "asc" }, select: { id: true, nameKy: true, nameRu: true } }),
  ["districts"],
  { tags: [TAGS.catalog], revalidate: 86400 },
);

export const getCategoriesWithCounts = unstable_cache(
  async () => {
    const now = new Date();
    const cats = await db.category.findMany({
      orderBy: { order: "asc" },
      include: {
        _count: {
          select: {
            tasks: {
              where: {
                status: "PUBLISHED",
                season: { status: "ACTIVE" },
                startsAt: { lte: now },
                OR: [{ kind: "OPEN" }, { endsAt: null }, { endsAt: { gte: now } }],
              },
            },
          },
        },
      },
    });
    return cats.map((c) => ({
      id: c.id,
      nameKy: c.nameKy,
      nameRu: c.nameRu,
      icon: c.icon,
      color: c.color,
      active: c._count.tasks,
    }));
  },
  ["categories-counts"],
  { tags: [TAGS.tasks, TAGS.catalog], revalidate: 600 },
);

export const getLevels = unstable_cache(
  async () => db.level.findMany({ orderBy: { order: "asc" } }),
  ["levels"],
  { tags: [TAGS.catalog], revalidate: 86400 },
);

export type FeedItem = {
  id: string;
  text: string;
  reviewedAt: string | null;
  team: { id: string; name: string; logoUrl: string | null };
  task: { id: string; titleKy: string; titleRu: string; categoryColor: string };
  photo: { url: string; width: number | null; height: number | null } | null;
};

/** Лента принятых отчётов — только с согласием команды (allowPublic). */
export const getPublicFeed = unstable_cache(
  async (cursor: string | null, take: number): Promise<{ items: FeedItem[]; next: string | null }> => {
    const rows = await db.submission.findMany({
      where: { status: "ACCEPTED", allowPublic: true, team: { status: "ACTIVE" } },
      orderBy: [{ reviewedAt: "desc" }, { id: "desc" }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        text: true,
        reviewedAt: true,
        team: { select: { id: true, name: true, logoUrl: true } },
        task: { select: { id: true, titleKy: true, titleRu: true, category: { select: { color: true } } } },
        files: { take: 1, select: { url: true, width: true, height: true } },
      },
    });
    const items = rows.slice(0, take).map((r) => ({
      id: r.id,
      text: r.text.length > 220 ? r.text.slice(0, 217) + "…" : r.text,
      reviewedAt: iso(r.reviewedAt),
      team: r.team,
      task: { id: r.task.id, titleKy: r.task.titleKy, titleRu: r.task.titleRu, categoryColor: r.task.category.color },
      photo: r.files[0] ?? null,
    }));
    return { items, next: rows.length > take ? rows[take - 1].id : null };
  },
  ["public-feed-v2"],
  { tags: [TAGS.feed], revalidate: 3600 },
);

export const getNewsList = unstable_cache(
  async (take: number) => {
    const rows = await db.news.findMany({
      where: { publishedAt: { not: null, lte: new Date() } },
      orderBy: { publishedAt: "desc" },
      take,
    });
    return rows.map((n) => ({ ...n, publishedAt: iso(n.publishedAt)!, createdAt: iso(n.createdAt)! }));
  },
  ["news-list"],
  { tags: [TAGS.news], revalidate: 3600 },
);

export const getPage = unstable_cache(
  async (slug: string) => db.page.findUnique({ where: { slug } }),
  ["page"],
  { tags: [TAGS.news], revalidate: 3600 },
);

export type TaskListItem = {
  id: string;
  titleKy: string;
  titleRu: string;
  kind: "DEADLINE" | "OPEN";
  points: number;
  startsAt: string;
  endsAt: string | null;
  status: "DRAFT" | "PUBLISHED" | "FINISHED" | "ARCHIVED";
  audience: "ALL" | "SCHOOLS" | "PARLIAMENTS" | "DISTRICT";
  category: { id: string; nameKy: string; nameRu: string; icon: string; color: string };
  level: { id: string; nameKy: string; nameRu: string };
  completedBy: number;
};

/** Задания активного сезона: идущие, завершённые и архивные. Черновики не видны. */
export const getPublicTasks = unstable_cache(
  async (): Promise<TaskListItem[]> => {
    const season = await getActiveSeasonRaw();
    if (!season) return [];
    const tasks = await db.task.findMany({
      where: { seasonId: season.id, status: { not: "DRAFT" } },
      orderBy: [{ endsAt: "asc" }, { createdAt: "desc" }],
      include: {
        category: { select: { id: true, nameKy: true, nameRu: true, icon: true, color: true } },
        level: { select: { id: true, nameKy: true, nameRu: true } },
      },
    });
    const done = await db.submission.groupBy({
      by: ["taskId", "teamId"],
      where: { status: "ACCEPTED", taskId: { in: tasks.map((t) => t.id) } },
    });
    const counts = new Map<string, number>();
    for (const d of done) counts.set(d.taskId, (counts.get(d.taskId) ?? 0) + 1);
    return tasks.map((t) => ({
      id: t.id,
      titleKy: t.titleKy,
      titleRu: t.titleRu,
      kind: t.kind,
      points: t.points,
      startsAt: t.startsAt.toISOString(),
      endsAt: iso(t.endsAt),
      status: t.status,
      audience: t.audience,
      category: t.category,
      level: t.level,
      completedBy: counts.get(t.id) ?? 0,
    }));
  },
  ["public-tasks"],
  { tags: [TAGS.tasks, TAGS.rating], revalidate: 600 },
);

export const getPublicTask = unstable_cache(
  async (id: string) => {
    const t = await db.task.findFirst({
      where: { id, status: { not: "DRAFT" } },
      include: {
        category: true,
        level: true,
        district: { select: { nameKy: true, nameRu: true } },
      },
    });
    if (!t) return null;
    const completed = await db.submission.groupBy({ by: ["teamId"], where: { taskId: id, status: "ACCEPTED" } });
    return {
      ...t,
      startsAt: t.startsAt.toISOString(),
      endsAt: iso(t.endsAt),
      createdAt: iso(t.createdAt),
      updatedAt: iso(t.updatedAt),
      completedBy: completed.length,
    };
  },
  ["public-task"],
  { tags: [TAGS.tasks, TAGS.rating], revalidate: 600 },
);

/** Публичный профиль команды: только имена участников, никаких контактов. */
export const getTeamProfile = unstable_cache(
  async (id: string) => {
    const team = await db.team.findFirst({
      where: { id, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        motto: true,
        logoUrl: true,
        captainId: true,
        school: { select: { name: true, type: true, district: { select: { nameKy: true, nameRu: true } } } },
        members: { where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } },
        badges: { select: { awardedAt: true, badge: true }, orderBy: { awardedAt: "asc" } },
      },
    });
    if (!team) return null;
    const { rows } = await getPublicRating();
    const row = rows.find((r) => r.team.id === id);
    const completed = await db.submission.findMany({
      where: { teamId: id, status: "ACCEPTED" },
      orderBy: { reviewedAt: "desc" },
      select: {
        id: true,
        awardedPoints: true,
        reviewedAt: true,
        task: { select: { id: true, titleKy: true, titleRu: true, category: { select: { nameKy: true, nameRu: true, color: true } } } },
      },
    });
    return {
      ...team,
      members: team.members.map((m) => ({ id: m.id, name: m.name, isCaptain: m.id === team.captainId })),
      badges: team.badges.map((b) => ({ ...b, awardedAt: iso(b.awardedAt) })),
      rank: row?.rank ?? null,
      points: row?.points ?? 0,
      total: rows.length,
      completed: completed.map((c) => ({ ...c, reviewedAt: iso(c.reviewedAt) })),
    };
  },
  ["team-profile"],
  { tags: [TAGS.rating, TAGS.teams], revalidate: 3600 },
);
