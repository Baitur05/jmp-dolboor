import { describe, expect, it } from "vitest";
import { recentForm, type FormSubmission, type FormTask } from "@/lib/domain/form";

const day = (n: number) => new Date(Date.UTC(2026, 9, n));
const team = { schoolType: "SCHOOL" as const, districtId: "d1", createdAt: day(1) };
const task = (id: string, over: Partial<FormTask> = {}): FormTask => ({
  id, titleKy: id, titleRu: id, status: "PUBLISHED", kind: "DEADLINE", startsAt: day(2), endsAt: day(10), audience: "ALL", districtId: null, ...over,
});
const sub = (taskId: string, status: FormSubmission["status"], reviewed: number | null = null): FormSubmission => ({
  taskId, status, reviewedAt: reviewed ? day(reviewed) : null,
});
const marks = (...args: Parameters<typeof recentForm>) => recentForm(...args).map((f) => `${f.taskId}${f.done ? "+" : "-"}`);

describe("последние задания команды", () => {
  it("принятый отчёт — выполнено, истёкший срок без него — не выполнено", () => {
    expect(marks([task("a"), task("b", { endsAt: day(12) })], [sub("a", "ACCEPTED", 9)], team, day(20))).toEqual(["a+", "b-"]);
  });

  it("отклонённый отчёт после срока — не выполнено", () => {
    expect(marks([task("a")], [sub("a", "REJECTED", 9)], team, day(20))).toEqual(["a-"]);
  });

  it("пока срок идёт или отчёт на проверке, результата нет", () => {
    const tasks = [task("open", { kind: "OPEN", endsAt: null }), task("later", { endsAt: day(25) }), task("review"), task("draft", { status: "DRAFT" })];
    expect(marks(tasks, [sub("review", "PENDING")], team, day(20))).toEqual([]);
  });

  it("открытое задание появляется, только когда выполнено", () => {
    expect(marks([task("open", { kind: "OPEN", endsAt: null })], [sub("open", "ACCEPTED", 5)], team, day(20))).toEqual(["open+"]);
  });

  it("чужие задания и задания до появления команды не считаются пропущенными", () => {
    const tasks = [task("parliament", { audience: "PARLIAMENTS" }), task("district", { audience: "DISTRICT", districtId: "d2" }), task("old", { endsAt: day(3) })];
    expect(marks(tasks, [], { ...team, createdAt: day(5) }, day(20))).toEqual([]);
  });

  it("заморозка не раскрывает отчёт, принятый позже", () => {
    expect(marks([task("a")], [sub("a", "ACCEPTED", 18)], team, day(15))).toEqual([]);
  });

  it("оставляет шесть последних, от старых к новым", () => {
    const tasks = [8, 3, 7, 4, 9, 5, 6].map((n) => task(`t${n}`, { endsAt: day(n) }));
    expect(marks(tasks, [], team, day(20))).toEqual(["t4-", "t5-", "t6-", "t7-", "t8-", "t9-"]);
  });
});
