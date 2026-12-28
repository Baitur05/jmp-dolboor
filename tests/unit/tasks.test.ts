import { describe, expect, it } from "vitest";
import { businessDaysBetween, daysLeft, isReviewOverdue, countStates, groupByCategory, isTaskOpen, parseKind, pickTaskState, seasonProgress, submissionAvailability, taskState } from "@/lib/domain/tasks";

const d = (s: string) => new Date(s);

describe("сроки", () => {
  it("прогресс сезона ограничен 0–100", () => {
    expect(seasonProgress(d("2026-01-01"), d("2026-01-11"), d("2026-01-06"))).toBe(50);
    expect(seasonProgress(d("2026-01-01"), d("2026-01-11"), d("2025-12-01"))).toBe(0);
    expect(seasonProgress(d("2026-01-01"), d("2026-01-11"), d("2027-01-01"))).toBe(100);
  });
  it("дней до дедлайна не бывает меньше нуля", () => {
    expect(daysLeft(d("2026-01-10"), d("2026-01-08"))).toBe(2);
    expect(daysLeft(d("2026-01-01"), d("2026-01-08"))).toBe(0);
  });
  it("просрочка проверки — больше 3 рабочих дней, выходные не считаются", () => {
    // пт 2026-12-18 → ср 2026-12-23: пн, вт, ср = 3 рабочих дня
    expect(businessDaysBetween(d("2026-12-18T10:00"), d("2026-12-23T10:00"))).toBe(3);
    expect(isReviewOverdue(d("2026-12-18T10:00"), d("2026-12-23T10:00"))).toBe(false);
    expect(isReviewOverdue(d("2026-12-18T10:00"), d("2026-12-24T10:00"))).toBe(true);
  });
});

describe("доступность задания", () => {
  const task = {
    status: "PUBLISHED" as const,
    kind: "DEADLINE" as const,
    startsAt: d("2026-01-01"),
    endsAt: d("2026-02-01"),
    audience: "ALL" as const,
    districtId: null,
    maxCompletions: 1,
  };
  const team = { schoolType: "SCHOOL" as const, districtId: "d1" };
  const now = d("2026-01-15");
  it("открыто в срок", () => expect(submissionAvailability(task, team, 0, now)).toBe("OK"));
  it("после дедлайна закрыто", () => expect(submissionAvailability(task, team, 0, d("2026-02-02"))).toBe("DEADLINE_PASSED"));
  it("открытое задание не имеет дедлайна", () =>
    expect(submissionAvailability({ ...task, kind: "OPEN", endsAt: null }, team, 0, d("2027-01-01"))).toBe("OK"));
  it("завершённое задание — срок истёк", () =>
    expect(submissionAvailability({ ...task, status: "FINISHED" }, team, 0, now)).toBe("DEADLINE_PASSED"));
  it("черновик недоступен", () => expect(submissionAvailability({ ...task, status: "DRAFT" }, team, 0, now)).toBe("NOT_PUBLISHED"));
  it("лимит выполнений", () => expect(submissionAvailability(task, team, 1, now)).toBe("LIMIT_REACHED"));
  it("аудитория", () => {
    expect(submissionAvailability({ ...task, audience: "PARLIAMENTS" }, team, 0, now)).toBe("AUDIENCE");
    expect(submissionAvailability({ ...task, audience: "DISTRICT", districtId: "d2" }, team, 0, now)).toBe("AUDIENCE");
  });
});

describe("разделы списка заданий", () => {
  const now = d("2026-01-15");
  const deadline = { status: "PUBLISHED" as const, kind: "DEADLINE" as const, startsAt: d("2026-01-01"), endsAt: d("2026-02-01") };
  const ended = { ...deadline, endsAt: d("2026-01-10") };
  const open = { ...deadline, kind: "OPEN" as const, endsAt: null };
  it("открытым считается опубликованное, начатое и не истёкшее задание", () => {
    expect(isTaskOpen(deadline, now)).toBe(true);
    expect(isTaskOpen(open, now)).toBe(true);
    expect(isTaskOpen(ended, now)).toBe(false);
    expect(isTaskOpen({ ...deadline, status: "FINISHED" }, now)).toBe(false);
    expect(isTaskOpen({ ...deadline, startsAt: d("2026-01-20") }, now)).toBe(false);
  });
  it("завершённое администратором уходит из «Идут», даже если срок ещё не вышел", () => {
    expect(taskState(deadline, now)).toBe("active");
    expect(taskState({ ...deadline, startsAt: d("2026-01-20") }, now)).toBe("active");
    expect(taskState(ended, now)).toBe("finished");
    expect(taskState({ ...deadline, status: "FINISHED" }, now)).toBe("finished");
    expect(taskState({ ...open, status: "FINISHED" }, now)).toBe("finished");
    expect(taskState({ ...ended, status: "ARCHIVED" }, now)).toBe("archived");
  });
  it("открывается первый непустой раздел, выбранный сохраняется, посторонние значения не учитываются", () => {
    expect(pickTaskState("", countStates([deadline, ended], now))).toBe("active");
    expect(pickTaskState("", countStates([ended], now))).toBe("finished");
    expect(pickTaskState("", countStates([], now))).toBe("active");
    expect(pickTaskState("archived", countStates([deadline], now))).toBe("archived");
    expect(pickTaskState("мусор", countStates([deadline], now))).toBe("active");
    expect(parseKind("OPEN")).toBe("OPEN");
    expect(parseKind("мусор")).toBe("");
  });
  it("задания делятся по категориям в их порядке, пустые категории пропускаются", () => {
    const groups = groupByCategory([{ id: "b" }, { id: "a" }, { id: "c" }], [{ n: 1, category: { id: "a" } }, { n: 2, category: { id: "b" } }, { n: 3, category: { id: "a" } }]);
    expect(groups.map((g) => [g.category.id, g.tasks.map((x) => x.n)])).toEqual([["b", [2]], ["a", [1, 3]]]);
  });
});
