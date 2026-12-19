/**
 * Значки команд — чистые правила. Значок держится, пока условие выполнено:
 * если администратор отменил принятие отчёта, лишний значок снимается.
 */
export type BadgeStats = {
  /** Принятые отчёты команды (сейчас в статусе ACCEPTED). */
  accepted: number;
  /** Категорий, в которых у команды есть принятый отчёт. */
  categoriesDone: number;
  /** Категорий, в которых вообще есть опубликованные задания. */
  categoriesTotal: number;
  /** Неотменённые бонусы за скорость. */
  speedBonuses: number;
};

type Rule = { current: (s: BadgeStats) => number; target: (s: BadgeStats) => number };

export const BADGE_RULES = {
  first_task: { current: (s) => s.accepted, target: () => 1 },
  five_tasks: { current: (s) => s.accepted, target: () => 5 },
  all_categories: { current: (s) => s.categoriesDone, target: (s) => s.categoriesTotal },
  speedster: { current: (s) => s.speedBonuses, target: () => 3 },
} satisfies Record<string, Rule>;

export type BadgeCode = keyof typeof BADGE_RULES;
export const BADGE_CODES = Object.keys(BADGE_RULES) as BadgeCode[];

export function isBadgeCode(code: string): code is BadgeCode {
  return code in BADGE_RULES;
}

/** Прогресс к значку; для неизвестного кода — null (значок выдаётся только вручную). */
export function badgeProgress(code: string, s: BadgeStats): { current: number; target: number; earned: boolean } | null {
  if (!isBadgeCode(code)) return null;
  const rule: Rule = BADGE_RULES[code];
  const target = rule.target(s);
  const current = Math.min(rule.current(s), target);
  // «Все категории» без единой категории не выдаётся
  return { current, target, earned: target > 0 && current >= target };
}

export function earnedBadges(s: BadgeStats): BadgeCode[] {
  return BADGE_CODES.filter((c) => badgeProgress(c, s)!.earned);
}

/** Что выдать и что снять, сравнив заработанное с уже выданным. */
export function diffBadges(earned: string[], held: string[]): { award: string[]; revoke: string[] } {
  const e = new Set(earned);
  const h = new Set(held);
  return {
    award: earned.filter((c) => !h.has(c)),
    // Значки без автоматического правила (выданные вручную) не трогаем
    revoke: held.filter((c) => isBadgeCode(c) && !e.has(c)),
  };
}
