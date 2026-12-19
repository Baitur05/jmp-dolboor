/**
 * Правила баллов 1–7 (чистая логика).
 * Транзакционность правила 1 и журнал проверяются в tests/integration.
 */
import { describe, expect, it } from "vitest";
import { manualAdjustmentSchema, planReversal, planReview, REASON, speedBonus } from "@/lib/domain/points";
import { computeStandings, type StandingEntry } from "@/lib/domain/standings";

const base = { maxPoints: 50, acceptedBefore: 5, speedBonusEnabled: false } as const;

describe("правило 1: баллы только при ACCEPTED", () => {
  it("принятие даёт запись с баллами", () => {
    const p = planReview({ ...base, decision: "ACCEPTED" });
    expect(p.ok && p.entries).toEqual([{ amount: 50, reason: REASON.accepted }]);
  });
  it.each(["NEEDS_REVISION", "REJECTED"] as const)("%s — без записей", (decision) => {
    const p = planReview({ ...base, decision, comment: "Нет фото", awardedPoints: 50 });
    expect(p.ok).toBe(true);
    expect(p.ok && p.entries).toEqual([]);
    expect(p.ok && p.awardedPoints).toBeNull();
  });
  it("доработка и отказ требуют комментарий", () => {
    expect(planReview({ ...base, decision: "REJECTED" })).toEqual({ ok: false, error: "COMMENT_REQUIRED" });
    expect(planReview({ ...base, decision: "NEEDS_REVISION", comment: "   " })).toEqual({ ok: false, error: "COMMENT_REQUIRED" });
  });
});

describe("правило 2: частичное выполнение — с комментарием", () => {
  it("меньше максимума без комментария — ошибка", () => {
    expect(planReview({ ...base, decision: "ACCEPTED", awardedPoints: 30 })).toEqual({ ok: false, error: "COMMENT_REQUIRED" });
  });
  it("с комментарием — начисляется указанное", () => {
    const p = planReview({ ...base, decision: "ACCEPTED", awardedPoints: 30, comment: "Не всё сделано" });
    expect(p.ok && p.entries[0].amount).toBe(30);
  });
  it("баллы вне 1..max отклоняются", () => {
    for (const awardedPoints of [0, -5, 51, 2.5]) {
      expect(planReview({ ...base, decision: "ACCEPTED", awardedPoints, comment: "x" })).toEqual({ ok: false, error: "POINTS_OUT_OF_RANGE" });
    }
  });
});

describe("правило 3: ручная корректировка — только с причиной", () => {
  it("без причины или с короткой — нельзя", () => {
    expect(manualAdjustmentSchema.safeParse({ teamId: "t", amount: 10, reason: "" }).success).toBe(false);
    expect(manualAdjustmentSchema.safeParse({ teamId: "t", amount: 10, reason: "abc" }).success).toBe(false);
  });
  it("ноль и огромные суммы — нельзя", () => {
    expect(manualAdjustmentSchema.safeParse({ teamId: "t", amount: 0, reason: "Форум молодёжи" }).success).toBe(false);
    expect(manualAdjustmentSchema.safeParse({ teamId: "t", amount: 20000, reason: "Форум молодёжи" }).success).toBe(false);
  });
  it("снятие баллов с причиной — можно", () => {
    expect(manualAdjustmentSchema.safeParse({ teamId: "t", amount: -15, reason: "Повтор чужого фото" }).success).toBe(true);
  });
});

describe("правило 4: отмена — обратной записью", () => {
  const entry = { id: "e1", amount: 25, reason: REASON.accepted, reversesId: null, reversedBy: null };
  it("обратная запись с противоположной суммой и ссылкой", () => {
    expect(planReversal(entry, "Ошибка жюри")).toEqual({ ok: true, amount: -25, reason: "Ошибка жюри", reversesId: "e1" });
  });
  it("нельзя отменить дважды и нельзя отменить отмену", () => {
    expect(planReversal({ ...entry, reversedBy: { id: "r" } }, "Ошибка жюри")).toEqual({ ok: false, error: "ALREADY_REVERSED" });
    expect(planReversal({ ...entry, reversesId: "e0" }, "Ошибка жюри")).toEqual({ ok: false, error: "IS_REVERSAL" });
    expect(planReversal(entry, "  ")).toEqual({ ok: false, error: "REASON_REQUIRED" });
  });
  it("после отмены сумма команды возвращается", () => {
    const t = new Date("2026-01-01");
    const entries: StandingEntry[] = [
      { id: "e1", teamId: "A", amount: 25, createdAt: new Date("2026-01-02"), reversesId: null },
      { id: "r1", teamId: "A", amount: -25, createdAt: new Date("2026-01-03"), reversesId: "e1" },
      { id: "e2", teamId: "A", amount: 10, createdAt: new Date("2026-01-04"), reversesId: null },
    ];
    expect(computeStandings([{ id: "A", name: "A", createdAt: t }], entries)[0].points).toBe(10);
  });
});

describe("правило 5: бонус +10 % первым трём", () => {
  it("первые три принятых получают бонус, четвёртый — нет", () => {
    expect([0, 1, 2, 3].map((n) => speedBonus(50, n, true))).toEqual([5, 5, 5, 0]);
  });
  it("бонус не меньше 1 балла и выключается настройкой сезона", () => {
    expect(speedBonus(4, 0, true)).toBe(1);
    expect(speedBonus(50, 0, false)).toBe(0);
  });
  it("бонус считается от фактически начисленных баллов", () => {
    const p = planReview({ maxPoints: 50, awardedPoints: 30, comment: "частично", decision: "ACCEPTED", acceptedBefore: 0, speedBonusEnabled: true });
    expect(p.ok && p.entries).toEqual([
      { amount: 30, reason: REASON.accepted },
      { amount: 3, reason: REASON.speedBonus },
    ]);
  });
});

const day = (d: number) => new Date(Date.UTC(2026, 0, d));
const teams = [
  { id: "A", name: "Ала-Тоо", createdAt: day(1) },
  { id: "B", name: "Бугу", createdAt: day(1) },
];
const e = (id: string, teamId: string, amount: number, d: number, reversesId: string | null = null): StandingEntry => ({
  id,
  teamId,
  amount,
  createdAt: day(d),
  reversesId,
});

describe("правило 6: при равенстве выше тот, кто набрал сумму раньше", () => {
  it("равные баллы — раньше набравший выше, независимо от алфавита", () => {
    const s = computeStandings(teams, [e("1", "B", 30, 3), e("2", "A", 20, 2), e("3", "A", 10, 5)]);
    expect(s.map((x) => [x.teamId, x.points, x.rank])).toEqual([
      ["B", 30, 1],
      ["A", 30, 2],
    ]);
  });
  it("исправленная ошибка не даёт преимущества по времени", () => {
    // A получила ошибочные 30 баллов 2-го (потом отменены), а законные 30 — только 6-го
    const s = computeStandings(teams, [e("x", "A", 30, 2), e("rx", "A", -30, 3, "x"), e("1", "B", 30, 4), e("2", "A", 30, 6)]);
    expect(s[0].teamId).toBe("B");
  });
  it("падение и повторный набор: момент — когда сумма достигнута впервые", () => {
    const s = computeStandings(teams, [e("1", "A", 40, 2), e("2", "A", -10, 3), e("3", "B", 30, 4)]);
    // A: 40 → 30, сумма 30 впервые достигнута 2-го (40 ≥ 30) — раньше B
    expect(s.map((x) => x.teamId)).toEqual(["A", "B"]);
  });
});

describe("правило 7: заморозка рейтинга", () => {
  const entries = [e("1", "A", 10, 2), e("2", "B", 20, 5), e("3", "A", 30, 8)];
  it("на дату заморозки учитываются только записи до неё", () => {
    const frozen = computeStandings(teams, entries, day(6));
    expect(frozen.map((x) => [x.teamId, x.points])).toEqual([
      ["B", 20],
      ["A", 10],
    ]);
  });
  it("актуальный рейтинг видит всё", () => {
    expect(computeStandings(teams, entries).map((x) => [x.teamId, x.points])).toEqual([
      ["A", 40],
      ["B", 20],
    ]);
  });
  it("отмена после даты заморозки на замороженный рейтинг не влияет", () => {
    const s = computeStandings(teams, [...entries, e("r", "B", -20, 7, "2")], day(6));
    expect(s.find((x) => x.teamId === "B")!.points).toBe(20);
  });
});
