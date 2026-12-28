import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { recentForm, type FormItem } from "@/lib/domain/form";
import { computeStandings, withWeeklyChange, type StandingEntry } from "@/lib/domain/standings";

export const TAGS = {
  rating: "rating",
  tasks: "tasks",
  news: "news",
  feed: "feed",
  teams: "teams",
  catalog: "catalog",
} as const;

/** Призовое место команды в завершённом сезоне. */
export type Prize = { place: 1 | 2 | 3; season: string };

export type RatingRow = {
  rank: number;
  points: number;
  change: number | null;
  /** Последние задания с результатом, от старых к новым. Есть только в публичном рейтинге. */
  form?: FormItem[];
  /** Кубок — только в итогах завершённого сезона. */
  prize?: Prize | null;
  team: {
    id: string;
    name: string;
    logoUrl: string | null;
    school: string;
    schoolType: "SCHOOL" | "PARLIAMENT";
    districtId: string;
    districtKy: string;
    districtRu: string;
  };
};

export type SeasonInfo = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  ratingFrozenFrom: string | null;
  speedBonus: boolean;
};

export async function getActiveSeasonRaw() {
  return db.season.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsAt: "desc" } });
}

export const getActiveSeason = unstable_cache(
  async (): Promise<SeasonInfo | null> => {
    const s = await getActiveSeasonRaw();
    if (!s) return null;
    return {
      id: s.id,
      name: s.name,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      ratingFrozenFrom: s.ratingFrozenFrom?.toISOString() ?? null,
      speedBonus: s.speedBonus,
    };
  },
  ["active-season"],
  { tags: [TAGS.rating, TAGS.catalog], revalidate: 3600 },
);

/**
 * Рейтинг сезона.
 * - mode "public": если включена заморозка — состояние на ratingFrozenFrom (правило 7);
 * - mode "live": актуальное (кабинет, админка).
 * - history: завершённый сезон. Участвуют команды, у которых в нём были баллы. Заблокированную
 *   позже команду не показываем, но её место никому не передаётся.
 */
export async function computeRating(
  seasonId: string,
  opts: { mode: "public" | "live"; categoryId?: string | null; frozenFrom?: Date | null; now?: Date; history?: boolean },
): Promise<RatingRow[]> {
  const now = opts.now ?? new Date();
  const asOf = opts.mode === "public" && opts.frozenFrom ? opts.frozenFrom : now;

  const [teams, entries] = await Promise.all([
    db.team.findMany({
      where: opts.history ? { points: { some: { seasonId } } } : { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        status: true,
        logoUrl: true,
        createdAt: true,
        school: { select: { name: true, type: true, district: { select: { id: true, nameKy: true, nameRu: true } } } },
      },
    }),
    db.pointsEntry.findMany({
      where: {
        seasonId,
        ...(opts.categoryId ? { submission: { task: { categoryId: opts.categoryId } } } : {}),
      },
      select: { id: true, teamId: true, amount: true, createdAt: true, reversesId: true },
    }),
  ]);

  // Обратная запись копирует submissionId исходной — фильтр по категории учитывает и её.
  const effective: StandingEntry[] = entries;

  const standings = withWeeklyChange(
    teams.map((t) => ({ id: t.id, name: t.name, createdAt: t.createdAt })),
    effective,
    asOf,
  );
  const byId = new Map(teams.map((t) => [t.id, t]));
  return standings.filter((s) => byId.get(s.teamId)!.status === "ACTIVE").map((s) => {
    const t = byId.get(s.teamId)!;
    return {
      rank: s.rank,
      points: s.points,
      change: s.change,
      team: {
        id: t.id,
        name: t.name,
        logoUrl: t.logoUrl,
        school: t.school.name,
        schoolType: t.school.type,
        districtId: t.school.district.id,
        districtKy: t.school.district.nameKy,
        districtRu: t.school.district.nameRu,
      },
    };
  });
}

/** Призёры завершённого сезона: команда → место. */
async function seasonPrizes(season: { id: string; name: string }): Promise<Map<string, Prize>> {
  const rows = await computeRating(season.id, { mode: "live", history: true });
  return new Map(
    rows
      .filter((r) => r.rank <= 3 && r.points > 0)
      .map((r) => [r.team.id, { place: r.rank as Prize["place"], season: season.name }]),
  );
}

/** Последние задания каждой команды сезона. */
async function seasonForm(seasonId: string, asOf: Date): Promise<Map<string, FormItem[]>> {
  const [tasks, submissions, teams] = await Promise.all([
    db.task.findMany({
      where: { seasonId, status: { not: "DRAFT" } },
      select: { id: true, titleKy: true, titleRu: true, status: true, kind: true, startsAt: true, endsAt: true, audience: true, districtId: true },
    }),
    db.submission.findMany({ where: { task: { seasonId } }, select: { teamId: true, taskId: true, status: true, reviewedAt: true } }),
    db.team.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, createdAt: true, school: { select: { type: true, districtId: true } } },
    }),
  ]);
  const byTeam = new Map<string, typeof submissions>();
  for (const s of submissions) {
    const list = byTeam.get(s.teamId);
    if (list) list.push(s);
    else byTeam.set(s.teamId, [s]);
  }
  return new Map(
    teams.map((t) => [
      t.id,
      recentForm(tasks, byTeam.get(t.id) ?? [], { schoolType: t.school.type, districtId: t.school.districtId, createdAt: t.createdAt }, asOf),
    ]),
  );
}

/**
 * Публичный рейтинг. Без seasonId — текущий сезон.
 * Завершённый сезон показывает итоги, заморозка на него не действует.
 */
export const getPublicRating = unstable_cache(
  async (seasonId: string | null = null) => {
    const season = seasonId
      ? await db.season.findFirst({ where: { id: seasonId, status: { not: "DRAFT" } } })
      : await getActiveSeasonRaw();
    if (!season) return { season: null, rows: [] as RatingRow[], frozenFrom: null as string | null };

    const finished = season.status === "FINISHED";
    const frozenFrom = finished ? null : season.ratingFrozenFrom;
    const [rows, form, prizes] = await Promise.all([
      computeRating(season.id, { mode: "public", frozenFrom, history: finished }),
      seasonForm(season.id, frozenFrom ?? new Date()),
      finished ? seasonPrizes(season) : new Map<string, Prize>(),
    ]);
    return {
      season: season.name,
      rows: rows.map((r) => ({ ...r, form: form.get(r.team.id) ?? [], prize: prizes.get(r.team.id) ?? null })),
      frozenFrom: frozenFrom?.toISOString() ?? null,
    };
  },
  ["public-rating"],
  { tags: [TAGS.rating], revalidate: 3600 },
);

export type SeasonOption = { id: string; name: string; active: boolean };

/** Сезоны для выбора года, новые первыми. */
export const getSeasonOptions = unstable_cache(
  async (): Promise<SeasonOption[]> => {
    const seasons = await db.season.findMany({ where: { status: { not: "DRAFT" } }, orderBy: { startsAt: "desc" } });
    return seasons.map((s) => ({ id: s.id, name: s.name, active: s.status === "ACTIVE" }));
  },
  ["season-options"],
  { tags: [TAGS.rating, TAGS.catalog], revalidate: 3600 },
);

/** Актуальный рейтинг (без заморозки) — для кабинета. Не кешируется между пользователями. */
export async function getLiveRating() {
  const season = await getActiveSeasonRaw();
  if (!season) return [];
  return computeRating(season.id, { mode: "live" });
}

/** Чистая функция, используемая и в тестах: состояние на дату. */
export { computeStandings };
