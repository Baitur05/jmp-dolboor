/**
 * Интеграционные тесты проверки отчётов на тестовой базе (DATABASE_URL_TEST).
 * Правило 1: баллы и статус — одна транзакция; правило 4: обратные записи;
 * правило 5 под конкуренцией; журнал AuditLog для каждого изменения.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import type { Db } from "@/lib/db";
import { REASON } from "@/lib/domain/points";
import type { Actor } from "@/lib/permissions";
import { adjustPoints, decideAppeal, reopenSubmission, reverseEntry, reviewSubmission } from "@/lib/services/review";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

suite("проверка отчётов (БД)", () => {
  let db: PrismaClient;
  let admin: Actor;
  let jury: Actor;
  let ids: { task: string; season: string; teams: string[]; schoolOther: string; schoolJury: string };

  const actor = (u: { id: string; role: Actor["role"]; schoolId: string | null }): Actor => ({
    id: u.id,
    role: u.role,
    teamId: null,
    schoolId: u.schoolId,
    juryCategoryIds: [],
    juryDistrictIds: [],
  });

  async function wipe() {
    // Порядок важен из-за внешних ключей
    await db.$executeRawUnsafe(
      'TRUNCATE "AuditLog","Notification","PointsEntry","SubmissionFile","Submission","Task","TeamBadge","Badge","Team","User","School","District","Category","Level","Season" RESTART IDENTITY CASCADE',
    );
  }

  async function submit(teamIndex: number) {
    const team = await db.team.findUniqueOrThrow({ where: { id: ids.teams[teamIndex] } });
    return db.submission.create({ data: { taskId: ids.task, teamId: team.id, authorId: team.captainId!, text: "Сделали" } });
  }

  beforeAll(async () => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  });
  afterAll(async () => {
    await db?.$disconnect();
  });

  beforeEach(async () => {
    await wipe();
    const district = await db.district.create({ data: { nameKy: "Нарын району", nameRu: "Нарынский район" } });
    const schoolJury = await db.school.create({ data: { name: "Мектеп 1", type: "SCHOOL", districtId: district.id } });
    const schoolOther = await db.school.create({ data: { name: "Мектеп 2", type: "SCHOOL", districtId: district.id } });
    const category = await db.category.create({ data: { nameKy: "Экология", nameRu: "Экология", icon: "leaf", color: "#11614a" } });
    const level = await db.level.create({ data: { name: "mid", nameKy: "Орто", nameRu: "Средний", basePoints: 50 } });
    const season = await db.season.create({
      data: { name: "test", startsAt: new Date("2026-01-01"), endsAt: new Date("2027-01-01"), status: "ACTIVE", speedBonus: true },
    });
    const task = await db.task.create({
      data: {
        titleKy: "Тапшырма",
        titleRu: "Задание",
        descriptionKy: "...",
        descriptionRu: "...",
        categoryId: category.id,
        levelId: level.id,
        points: 50,
        kind: "OPEN",
        startsAt: new Date("2026-01-01"),
        maxCompletions: 1,
        status: "PUBLISHED",
        seasonId: season.id,
      },
    });
    const teams: string[] = [];
    for (let i = 0; i < 5; i++) {
      const schoolId = i === 0 ? schoolJury.id : schoolOther.id;
      const team = await db.team.create({ data: { name: `Команда ${i}`, schoolId } });
      const cap = await db.user.create({ data: { name: `Капитан ${i}`, login: `cap${i}`, passwordHash: "x", role: "CAPTAIN", teamId: team.id } });
      await db.team.update({ where: { id: team.id }, data: { captainId: cap.id } });
      teams.push(team.id);
    }
    await db.badge.createMany({
      data: [
        { code: "first_task", nameKy: "Биринчи кадам", nameRu: "Первый шаг", descriptionKy: "-", descriptionRu: "-", icon: "step" },
        { code: "speedster", nameKy: "Шамдагай", nameRu: "Быстрые", descriptionKy: "-", descriptionRu: "-", icon: "bolt" },
      ],
    });
    const a = await db.user.create({ data: { name: "Админ", login: "admin", passwordHash: "x", role: "ADMIN" } });
    const j = await db.user.create({ data: { name: "Жюри", login: "jury", passwordHash: "x", role: "JURY", schoolId: schoolJury.id } });
    admin = actor(a);
    jury = actor(j);
    ids = { task: task.id, season: season.id, teams, schoolJury: schoolJury.id, schoolOther: schoolOther.id };
  });

  const client = () => db as unknown as Db;

  it("принятие: статус, баллы, бонус, уведомление и журнал вместе", async () => {
    const s = await submit(1);
    const r = await reviewSubmission(client(), jury, { submissionId: s.id, decision: "ACCEPTED" });
    expect(r.ok).toBe(true);
    const after = await db.submission.findUniqueOrThrow({ where: { id: s.id }, include: { pointsEntries: true } });
    expect(after.status).toBe("ACCEPTED");
    expect(after.reviewerId).toBe(jury.id);
    expect(after.pointsEntries.map((e) => [e.reason, e.amount]).sort()).toEqual([
      [REASON.accepted, 50],
      [REASON.speedBonus, 5],
    ]);
    expect(await db.notification.count({ where: { teamId: s.teamId, kind: "review" } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: s.id, action: "submission.review" } })).toBe(1);
  });

  it("повторная проверка того же отчёта ничего не начисляет", async () => {
    const s = await submit(1);
    await reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED" });
    const again = await reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED" });
    expect(again).toEqual({ ok: false, error: "WRONG_STATUS" });
    expect(await db.pointsEntry.count({ where: { submissionId: s.id } })).toBe(2);
  });

  it("ошибка решения — ни статус, ни баллы не меняются", async () => {
    const s = await submit(1);
    const r = await reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED", awardedPoints: 20 });
    expect(r).toEqual({ ok: false, error: "COMMENT_REQUIRED" });
    expect((await db.submission.findUniqueOrThrow({ where: { id: s.id } })).status).toBe("PENDING");
    expect(await db.pointsEntry.count()).toBe(0);
    expect(await db.auditLog.count()).toBe(0);
  });

  it("жюри не проверяет команды своей школы", async () => {
    const s = await submit(0);
    expect(await reviewSubmission(client(), jury, { submissionId: s.id, decision: "ACCEPTED" })).toEqual({ ok: false, error: "FORBIDDEN" });
  });

  it("одновременная проверка: бонус получают ровно три отчёта", async () => {
    const subs = await Promise.all([1, 2, 3, 4].map((i) => submit(i)));
    const results = await Promise.all(subs.map((s) => reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED" })));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(await db.pointsEntry.count({ where: { reason: REASON.speedBonus } })).toBe(3);
  });

  it("отмена принятия: обратные записи, отчёт снова на проверке", async () => {
    const s = await submit(1);
    await reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED" });
    expect(await reopenSubmission(client(), jury, { submissionId: s.id, reason: "Ошибка жюри" })).toEqual({ ok: false, error: "FORBIDDEN" });
    const r = await reopenSubmission(client(), admin, { submissionId: s.id, reason: "Ошибка жюри" });
    expect(r.ok).toBe(true);
    const entries = await db.pointsEntry.findMany({ where: { submissionId: s.id } });
    expect(entries).toHaveLength(4); // ничего не удалено
    expect(entries.reduce((sum, e) => sum + e.amount, 0)).toBe(0);
    expect((await db.submission.findUniqueOrThrow({ where: { id: s.id } })).status).toBe("PENDING");
    expect(await db.auditLog.count({ where: { action: "submission.reopen" } })).toBe(1);
  });

  it("ручная корректировка — только админ и только с причиной; отмена — один раз", async () => {
    const teamId = ids.teams[2];
    expect(await adjustPoints(client(), jury, { teamId, amount: 10, reason: "Форум молодёжи" })).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await adjustPoints(client(), admin, { teamId, amount: 10, reason: "" })).toEqual({ ok: false, error: "REASON_REQUIRED" });
    const r = await adjustPoints(client(), admin, { teamId, amount: 10, reason: "Форум молодёжи" });
    expect(r.ok).toBe(true);
    const entryId = r.ok ? r.entryId : "";
    expect((await reverseEntry(client(), admin, { entryId, reason: "Ошибочно" })).ok).toBe(true);
    expect(await reverseEntry(client(), admin, { entryId, reason: "Ошибочно" })).toEqual({ ok: false, error: "ALREADY_REVERSED" });
    expect(await db.pointsEntry.count({ where: { teamId } })).toBe(2);
    expect(await db.auditLog.count({ where: { action: { in: ["points.adjust", "points.reverse"] } } })).toBe(2);
  });

  it("апелляция: не тот же проверяющий; удовлетворённая — снова на проверке", async () => {
    const s = await submit(1);
    await reviewSubmission(client(), jury, { submissionId: s.id, decision: "REJECTED", comment: "Нет фото" });
    await db.submission.update({ where: { id: s.id }, data: { appealStatus: "PENDING", appealUsed: true, appealText: "Фото есть" } });
    expect(await decideAppeal(client(), jury, { submissionId: s.id, grant: true, comment: "ок" })).toEqual({ ok: false, error: "FORBIDDEN" });
    expect((await decideAppeal(client(), admin, { submissionId: s.id, grant: true, comment: "Проверим ещё раз" })).ok).toBe(true);
    const after = await db.submission.findUniqueOrThrow({ where: { id: s.id } });
    expect([after.status, after.appealStatus]).toEqual(["PENDING", "GRANTED"]);
  });

  it("значок выдаётся вместе с принятием и снимается при отмене", async () => {
    const s = await submit(1);
    await reviewSubmission(client(), admin, { submissionId: s.id, decision: "ACCEPTED" });
    const held = () => db.teamBadge.findMany({ where: { teamId: s.teamId }, include: { badge: true } });
    expect((await held()).map((b) => b.badge.code)).toEqual(["first_task"]);
    expect(await db.notification.count({ where: { teamId: s.teamId, kind: "badge" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "badge.award", entityId: s.teamId } })).toBe(1);

    await reopenSubmission(client(), admin, { submissionId: s.id, reason: "Ошибка жюри" });
    expect(await held()).toEqual([]);
    expect(await db.auditLog.count({ where: { action: "badge.revoke", entityId: s.teamId } })).toBe(1);
  });
});
