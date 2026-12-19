import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { computeStandings, withWeeklyChange, type StandingEntry } from "@/lib/domain/standings";

export const TAGS = {
  rating: "rating",
  tasks: "tasks",
  news: "news",
  feed: "feed",
  teams: "teams",
  catalog: "catalog",
} as const;

export type RatingRow = {
  rank: number;
  points: number;
  change: number | null;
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
 */
export async function computeRating(
  seasonId: string,
  opts: { mode: "public" | "live"; categoryId?: string | null; frozenFrom?: Date | null; now?: Date },
): Promise<RatingRow[]> {
  const now = opts.now ?? new Date();
  const asOf = opts.mode === "public" && opts.frozenFrom ? opts.frozenFrom : now;

  const [teams, entries] = await Promise.all([
    db.team.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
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
  return standings.map((s) => {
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

export const getPublicRating = unstable_cache(
  async (categoryId: string | null) => {
    const season = await getActiveSeasonRaw();
    if (!season) return { season: null, rows: [] as RatingRow[], frozenFrom: null as string | null };
    const rows = await computeRating(season.id, {
      mode: "public",
      categoryId,
      frozenFrom: season.ratingFrozenFrom,
    });
    return { season: season.name, rows, frozenFrom: season.ratingFrozenFrom?.toISOString() ?? null };
  },
  ["public-rating"],
  { tags: [TAGS.rating], revalidate: 3600 },
);

/** Актуальный рейтинг (без заморозки) — для кабинета. Не кешируется между пользователями. */
export async function getLiveRating() {
  const season = await getActiveSeasonRaw();
  if (!season) return [];
  return computeRating(season.id, { mode: "live" });
}

/** Чистая функция, используемая и в тестах: состояние на дату. */
export { computeStandings };
