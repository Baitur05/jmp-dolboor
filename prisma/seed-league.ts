/**
 * Тестовые данные для рейтинга по годам: два завершённых сезона с победителями
 * и завершённые еженедельные задания текущего сезона.
 * Вызывается из seed.ts. Можно запустить и отдельно, поверх готовой базы: ничего не удаляет,
 * повторный запуск ничего не добавляет.
 *   npx tsx prisma/seed-league.ts
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { earnedBadges } from "../src/lib/domain/badges";

const DAY = 24 * 60 * 60 * 1000;
const YEAR = 365;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY);

const TEAMS = ["Тулпар", "Ала-Тоо", "Нарын жылдыздары", "Ак-Шумкар", "Теңир-Тоо", "Жаңы муун"] as const;

/** done — кто выполнил, в порядке TEAMS. from/to — дней назад. */
type LeagueTask = { ky: string; ru: string; cat: string; level: "Лёгкий" | "Средний" | "Сложный"; from: number; to: number; done: string };

// 2025–2026: 1. Тулпар, 2. Ак-Шумкар, 3. Нарын жылдыздары
const LAST_YEAR: LeagueTask[] = [
  { ky: "Мектеп короосун тазалоо", ru: "Уборка школьного двора", cat: "Экология", level: "Лёгкий", from: 410, to: 395, done: "110110" },
  { ky: "Кенже класстар үчүн «Шайыр старт»", ru: "«Весёлые старты» для младших классов", cat: "Спорт и здоровье", level: "Средний", from: 385, to: 370, done: "101110" },
  { ky: "Кыргызстандын тарыхы боюнча викторина", ru: "Викторина по истории Кыргызстана", cat: "Образование", level: "Средний", from: 360, to: 345, done: "111000" },
  { ky: "Муктаж үй-бүлөлөргө жылуу кийим", ru: "Тёплые вещи для нуждающихся семей", cat: "Волонтёрство", level: "Средний", from: 335, to: 320, done: "001100" },
  { ky: "Өз айылы тууралуу видеоролик", ru: "Видеоролик о своём селе", cat: "Медиа", level: "Лёгкий", from: 310, to: 295, done: "111010" },
  { ky: "Нооруз майрамына концерт", ru: "Концерт к празднику Нооруз", cat: "Культура и традиции", level: "Сложный", from: 290, to: 270, done: "110100" },
  { ky: "Парк үчүн чымчык уялары", ru: "Скворечники для парка", cat: "Экология", level: "Средний", from: 265, to: 250, done: "101100" },
  { ky: "Айыл китепканасына жардам", ru: "Помощь сельской библиотеке", cat: "Волонтёрство", level: "Лёгкий", from: 245, to: 225, done: "101010" },
];

// 2024–2025: 1. Ала-Тоо, 2. Тулпар, 3. Теңир-Тоо
const TWO_YEARS_AGO: LeagueTask[] = [
  { ky: "Мини-футбол турнири", ru: "Турнир по мини-футболу", cat: "Спорт и здоровье", level: "Лёгкий", from: 775, to: 755, done: "111000" },
  { ky: "Эл өнөрчүлүгүнүн көргөзмөсү", ru: "Выставка народных ремёсел", cat: "Культура и традиции", level: "Средний", from: 745, to: 725, done: "011110" },
  { ky: "Кенже окуучуларга акысыз сабак", ru: "Бесплатные уроки для младших", cat: "Образование", level: "Средний", from: 715, to: 695, done: "110010" },
  { ky: "Бүтүрүүчүлөр аллеясы: 20 көчөт", ru: "Аллея выпускников: 20 деревьев", cat: "Экология", level: "Сложный", from: 685, to: 665, done: "110010" },
  { ky: "Балдарга жаңы жылдык белек", ru: "Новогодние подарки детям", cat: "Волонтёрство", level: "Средний", from: 655, to: 635, done: "111100" },
  { ky: "«Менин мектебим» фотокөргөзмөсү", ru: "Фотовыставка «Моя школа»", cat: "Медиа", level: "Лёгкий", from: 620, to: 600, done: "101010" },
];

const THIS_YEAR: LeagueTask[] = [
  { ky: "Кыргыз тили күнү", ru: "День кыргызского языка", cat: "Образование", level: "Лёгкий", from: 34, to: 27, done: "101100" },
  { ky: "Күзгү кросс", ru: "Осенний кросс", cat: "Спорт и здоровье", level: "Лёгкий", from: 28, to: 22, done: "110110" },
  { ky: "Мугалимге ачык кат", ru: "Открытка учителю", cat: "Волонтёрство", level: "Лёгкий", from: 23, to: 17, done: "011101" },
  { ky: "Макулатура чогултуу", ru: "Сбор макулатуры", cat: "Экология", level: "Лёгкий", from: 18, to: 13, done: "101010" },
  { ky: "Улуттук кийим күнү", ru: "День национальной одежды", cat: "Культура и традиции", level: "Лёгкий", from: 14, to: 8, done: "110011" },
  { ky: "Мектеп жаңылыгы", ru: "Новость о своей школе", cat: "Медиа", level: "Лёгкий", from: 9, to: 4, done: "111101" },
];

export async function seedLeague(db: PrismaClient): Promise<number> {
  const current = await db.season.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsAt: "desc" } });
  const reviewer = await db.user.findUnique({ where: { login: "jury2" } });
  const [teams, categories, levels] = await Promise.all([
    db.team.findMany({ where: { name: { in: [...TEAMS] } } }),
    db.category.findMany(),
    db.level.findMany(),
  ]);
  if (!current || !reviewer || teams.length !== TEAMS.length) {
    throw new Error("Нужна база с тестовыми командами: сначала npm run db:seed");
  }
  const team = (i: number) => teams.find((t) => t.name === TEAMS[i])!;
  let added = 0;

  async function addTasks(seasonId: string, list: LeagueTask[]) {
    for (const t of list) {
      if (await db.task.findFirst({ where: { seasonId, titleRu: t.ru } })) continue;
      const category = categories.find((c) => c.nameRu === t.cat);
      const level = levels.find((l) => l.nameRu === t.level);
      if (!category || !level) throw new Error(`Нет категории «${t.cat}» или уровня «${t.level}»`);
      const task = await db.task.create({
        data: {
          titleKy: t.ky, titleRu: t.ru,
          descriptionKy: "Командаңар менен аткарып, сүрөт жана кыскача отчёт жөнөткүлө.",
          descriptionRu: "Выполните задание всей командой, пришлите фото и короткий отчёт.",
          categoryId: category.id, levelId: level.id, points: level.basePoints, kind: "DEADLINE",
          startsAt: daysAgo(t.from), endsAt: daysAgo(t.to), createdAt: daysAgo(t.from), status: "FINISHED", seasonId,
        },
      });
      for (const [i, mark] of [...t.done].entries()) {
        if (mark !== "1") continue;
        const { id: teamId, captainId } = team(i);
        // У каждой команды своё время проверки: при равенстве баллов порядок однозначен
        const reviewedAt = new Date(daysAgo(t.to + 1).getTime() + i * 60 * 60 * 1000);
        const submission = await db.submission.create({
          data: {
            taskId: task.id, teamId, authorId: captainId!, text: "Тапшырма аткарылды.", status: "ACCEPTED",
            reviewerId: reviewer!.id, awardedPoints: task.points, submittedAt: new Date(reviewedAt.getTime() - DAY / 2), reviewedAt,
          },
        });
        await db.pointsEntry.create({
          data: { teamId, seasonId, submissionId: submission.id, amount: task.points, reason: "submission.accepted", createdById: reviewer!.id, createdAt: reviewedAt },
        });
      }
      added++;
    }
  }

  const pastSeasons = [
    { name: "2025–2026", startsAt: daysAgo(60 + YEAR), endsAt: daysAgo(60 + YEAR - 210), tasks: LAST_YEAR },
    { name: "2024–2025", startsAt: daysAgo(60 + 2 * YEAR), endsAt: daysAgo(60 + 2 * YEAR - 210), tasks: TWO_YEARS_AGO },
  ];
  for (const { tasks, ...data } of pastSeasons) {
    const season =
      (await db.season.findFirst({ where: { name: data.name } })) ?? (await db.season.create({ data: { ...data, status: "FINISHED" } }));
    await addTasks(season.id, tasks);
  }
  await addTasks(current.id, THIS_YEAR);

  // Пять команд участвуют третий год, «Жаңы муун» — новичок
  for (const [i, name] of TEAMS.entries()) {
    if (name === "Жаңы муун") continue;
    const createdAt = daysAgo(60 + 2 * YEAR + 10 - i);
    if (team(i).createdAt > createdAt) await db.team.update({ where: { id: team(i).id }, data: { createdAt } });
  }
  return added;
}

/** Выдать значки по тем же правилам, что и при проверке отчётов. Уже выданные не трогает. */
export async function awardBadges(db: PrismaClient): Promise<number> {
  const badges = await db.badge.findMany();
  const categoriesTotal = await db.category.count({ where: { tasks: { some: { status: { in: ["PUBLISHED", "FINISHED"] } } } } });
  let awarded = 0;
  for (const { id: teamId } of await db.team.findMany({ select: { id: true } })) {
    const accepted = await db.submission.findMany({
      where: { teamId, status: "ACCEPTED" },
      select: { reviewedAt: true, task: { select: { categoryId: true } } },
    });
    const speedBonuses = await db.pointsEntry.count({
      where: { teamId, reason: "submission.speedBonus", reversesId: null, reversedBy: { is: null } },
    });
    const codes = earnedBadges({
      accepted: accepted.length,
      categoriesDone: new Set(accepted.map((a) => a.task.categoryId)).size,
      categoriesTotal,
      speedBonuses,
    });
    const awardedAt = accepted.reduce((m, a) => (a.reviewedAt && a.reviewedAt > m ? a.reviewedAt : m), daysAgo(30));
    const { count } = await db.teamBadge.createMany({
      data: badges.filter((b) => codes.some((c) => c === b.code)).map((b) => ({ teamId, badgeId: b.id, awardedAt })),
      skipDuplicates: true,
    });
    awarded += count;
  }
  return awarded;
}

// Запуск отдельной командой
if (process.argv[1] && path.basename(process.argv[1]) === "seed-league.ts") {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "1") {
    console.error("Seed refused in production (set ALLOW_SEED=1 to override).");
    process.exit(1);
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.SEED_DATABASE_URL ?? process.env.DATABASE_URL }) });
  seedLeague(db)
    .then(async (tasks) => console.log(`League OK: +${tasks} tasks, +${await awardBadges(db)} badges.`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
