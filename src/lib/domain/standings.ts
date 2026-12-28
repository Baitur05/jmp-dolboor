/**
 * Расчёт рейтинга (чистая логика).
 * 6. При равенстве баллов выше команда, которая раньше набрала эту сумму.
 * 7. Заморозка: публичный рейтинг считается на дату asOf = ratingFrozenFrom.
 */
export type StandingEntry = {
  id: string;
  teamId: string;
  amount: number;
  createdAt: Date;
  reversesId: string | null;
};

export type StandingTeam = { id: string; name: string; createdAt: Date };

export type Standing = {
  teamId: string;
  points: number;
  /** Момент, когда команда впервые набрала свою текущую сумму. */
  reachedAt: Date;
  rank: number;
};

/**
 * Ошибочное начисление и его обратная запись взаимно исключаются из хронологии,
 * чтобы исправленная ошибка не давала преимущества при равенстве.
 */
function effectiveEntries(entries: StandingEntry[]): StandingEntry[] {
  const reversed = new Set<string>();
  for (const e of entries) if (e.reversesId) reversed.add(e.reversesId);
  return entries.filter((e) => !e.reversesId && !reversed.has(e.id));
}

export function computeStandings(
  teams: StandingTeam[],
  allEntries: StandingEntry[],
  asOf?: Date | null,
): Standing[] {
  const visible = asOf ? allEntries.filter((e) => e.createdAt <= asOf) : allEntries;
  // Обратная запись, сделанная после asOf, ещё «не случилась» — фильтр выше это учитывает.
  const entries = effectiveEntries(visible).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const byTeam = new Map<string, StandingEntry[]>();
  for (const e of entries) {
    const list = byTeam.get(e.teamId);
    if (list) list.push(e);
    else byTeam.set(e.teamId, [e]);
  }

  const rows = teams.map((team) => {
    const list = byTeam.get(team.id) ?? [];
    const total = list.reduce((s, e) => s + e.amount, 0);
    let reachedAt = team.createdAt;
    if (total > 0) {
      let running = 0;
      for (const e of list) {
        running += e.amount;
        if (running >= total) {
          reachedAt = e.createdAt;
          break;
        }
      }
    }
    return { teamId: team.id, name: team.name, points: total, reachedAt };
  });

  rows.sort(
    (a, b) =>
      b.points - a.points ||
      a.reachedAt.getTime() - b.reachedAt.getTime() ||
      a.name.localeCompare(b.name),
  );

  return rows.map((r, i) => ({ teamId: r.teamId, points: r.points, reachedAt: r.reachedAt, rank: i + 1 }));
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Изменение места за неделю: положительное — команда поднялась. */
export function withWeeklyChange(
  teams: StandingTeam[],
  entries: StandingEntry[],
  asOf: Date,
): (Standing & { change: number | null })[] {
  const now = computeStandings(teams, entries, asOf);
  const weekAgo = new Date(asOf.getTime() - WEEK_MS);
  const prevTeams = teams.filter((t) => t.createdAt <= weekAgo);
  const prev = new Map(computeStandings(prevTeams, entries, weekAgo).map((s) => [s.teamId, s.rank]));
  return now.map((s) => {
    const before = prev.get(s.teamId);
    return { ...s, change: before === undefined ? null : before - s.rank };
  });
}

/** Сколько команд видно в рейтинге на главной сразу, остальные — по кнопке. */
export const RATING_PREVIEW = 10;
