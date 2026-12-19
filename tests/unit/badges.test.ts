import { describe, expect, it } from "vitest";
import { badgeProgress, diffBadges, earnedBadges, type BadgeStats } from "@/lib/domain/badges";

const base: BadgeStats = { accepted: 0, categoriesDone: 0, categoriesTotal: 4, speedBonuses: 0 };

describe("значки", () => {
  it("без принятых отчётов значков нет", () => {
    expect(earnedBadges(base)).toEqual([]);
  });

  it("первый принятый отчёт — «Первый шаг», пятый — «Пять звёзд»", () => {
    expect(earnedBadges({ ...base, accepted: 1, categoriesDone: 1 })).toEqual(["first_task"]);
    expect(earnedBadges({ ...base, accepted: 5, categoriesDone: 1 })).toEqual(["first_task", "five_tasks"]);
  });

  it("«Разносторонние» — только когда закрыты все категории", () => {
    expect(earnedBadges({ ...base, accepted: 3, categoriesDone: 3 })).not.toContain("all_categories");
    expect(earnedBadges({ ...base, accepted: 4, categoriesDone: 4 })).toContain("all_categories");
  });

  it("без категорий «Разносторонние» не выдаётся", () => {
    expect(badgeProgress("all_categories", { ...base, categoriesTotal: 0 })).toEqual({ current: 0, target: 0, earned: false });
  });

  it("«Быстрые» — три бонуса за скорость", () => {
    expect(earnedBadges({ ...base, accepted: 3, categoriesDone: 1, speedBonuses: 2 })).not.toContain("speedster");
    expect(earnedBadges({ ...base, accepted: 3, categoriesDone: 1, speedBonuses: 3 })).toContain("speedster");
  });

  it("прогресс не превышает цель", () => {
    expect(badgeProgress("five_tasks", { ...base, accepted: 9 })).toEqual({ current: 5, target: 5, earned: true });
    expect(badgeProgress("unknown", base)).toBeNull();
  });

  it("сравнение: выдать новое, снять потерянное, ручные значки не трогать", () => {
    expect(diffBadges(["first_task", "speedster"], ["first_task", "five_tasks", "jury_choice"])).toEqual({
      award: ["speedster"],
      revoke: ["five_tasks"],
    });
  });
});
