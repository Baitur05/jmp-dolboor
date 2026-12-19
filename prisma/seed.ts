/**
 * Сид для локальной разработки. Ничего не отправляет наружу.
 * Пароли берутся из .env (SEED_ADMIN_PASSWORD, SEED_DEFAULT_PASSWORD).
 * ВНИМАНИЕ: полностью очищает базу.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { earnedBadges } from "../src/lib/domain/badges";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "1") {
  console.error("Seed refused in production (set ALLOW_SEED=1 to override).");
  process.exit(1);
}

const url = process.env.SEED_DATABASE_URL ?? process.env.DATABASE_URL;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const defaultPassword = process.env.SEED_DEFAULT_PASSWORD;
if (!adminPassword || !defaultPassword) {
  console.error("Set SEED_ADMIN_PASSWORD and SEED_DEFAULT_PASSWORD in .env");
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * DAY);
const daysAhead = (d: number) => new Date(now + d * DAY);

async function wipe() {
  await db.$transaction([
    db.teamBadge.deleteMany(),
    db.badge.deleteMany(),
    db.notification.deleteMany(),
    db.auditLog.deleteMany(),
    db.pointsEntry.updateMany({ data: { reversesId: null } }),
    db.pointsEntry.deleteMany(),
    db.submissionFile.deleteMany(),
    db.submission.deleteMany(),
    db.task.deleteMany(),
    db.season.deleteMany(),
    db.level.deleteMany(),
    db.team.updateMany({ data: { captainId: null } }),
    db.user.deleteMany(),
    db.team.deleteMany(),
    db.category.deleteMany(),
    db.school.deleteMany(),
    db.district.deleteMany(),
    db.news.deleteMany(),
    db.page.deleteMany(),
    db.loginAttempt.deleteMany(),
    db.contactMessage.deleteMany(),
  ]);
}

async function main() {
  await wipe();
  const hashAdmin = await bcrypt.hash(adminPassword!, 12);
  const hashDefault = await bcrypt.hash(defaultPassword!, 12);

  // --- Районы ---
  const districtData = [
    ["at-bashy", "Ат-Башы району", "Ат-Башинский район"],
    ["ak-talaa", "Ак-Талаа району", "Ак-Талинский район"],
    ["jumgal", "Жумгал району", "Джумгальский район"],
    ["kochkor", "Кочкор району", "Кочкорский район"],
    ["naryn-rayon", "Нарын району", "Нарынский район"],
    ["naryn-city", "Нарын шаары", "г. Нарын"],
  ] as const;
  const districts: Record<string, string> = {};
  for (const [i, [key, ky, ru]] of districtData.entries()) {
    const d = await db.district.create({ data: { nameKy: ky, nameRu: ru, order: i } });
    districts[key] = d.id;
  }

  // --- Школы и парламенты ---
  const schoolData = [
    ["s1", "Ат-Башы №1 орто мектеби", "SCHOOL", "at-bashy"],
    ["s2", "Ак-Талаа району мектеп парламенти", "PARLIAMENT", "ak-talaa"],
    ["s3", "Чаек орто мектеби", "SCHOOL", "jumgal"],
    ["s4", "Кочкор №2 орто мектеби", "SCHOOL", "kochkor"],
    ["s5", "Нарын району мектеп парламенти", "PARLIAMENT", "naryn-rayon"],
    ["s6", "Нарын шаарындагы №3 гимназия", "SCHOOL", "naryn-city"],
  ] as const;
  const schools: Record<string, string> = {};
  for (const [key, name, type, district] of schoolData) {
    const s = await db.school.create({ data: { name, type, districtId: districts[district] } });
    schools[key] = s.id;
  }

  // --- Категории ---
  const categoryData = [
    ["eco", "Экология", "Экология", "leaf", "#2f7d4f"],
    ["sport", "Спорт жана ден соолук", "Спорт и здоровье", "run", "#c4532d"],
    ["edu", "Билим", "Образование", "book", "#2b5c9e"],
    ["volunteer", "Волонтёрлук", "Волонтёрство", "hands", "#a8326b"],
    ["media", "Медиа", "Медиа", "camera", "#6b4fa0"],
    ["culture", "Маданият жана салт", "Культура и традиции", "yurt", "#9a6b12"],
  ] as const;
  const cats: Record<string, string> = {};
  for (const [i, [key, ky, ru, icon, color]] of categoryData.entries()) {
    const c = await db.category.create({ data: { nameKy: ky, nameRu: ru, icon, color, order: i } });
    cats[key] = c.id;
  }

  // --- Уровни ---
  const levelData = [
    ["easy", "Лёгкий", "Жеңил", "Лёгкий", 10],
    ["medium", "Средний", "Орто", "Средний", 25],
    ["hard", "Сложный", "Татаал", "Сложный", 50],
    ["challenge", "Челлендж", "Челлендж", "Челлендж", 100],
  ] as const;
  const levels: Record<string, { id: string; points: number }> = {};
  for (const [i, [key, name, ky, ru, pts]] of levelData.entries()) {
    const l = await db.level.create({ data: { name, nameKy: ky, nameRu: ru, basePoints: pts, order: i } });
    levels[key] = { id: l.id, points: pts };
  }

  // --- Сезон ---
  const season = await db.season.create({
    data: {
      name: "2026–2027",
      startsAt: daysAgo(60),
      endsAt: daysAhead(150),
      status: "ACTIVE",
      speedBonus: true,
    },
  });

  // --- Персонал ---
  const admin = await db.user.create({
    data: { name: "Админ ЖМП", login: (process.env.SEED_ADMIN_LOGIN ?? "admin").toLowerCase(), passwordHash: hashAdmin, role: "ADMIN" },
  });
  // jury1 — из школы s1: не может проверять команду «Тулпар» (конфликт интересов)
  const jury1 = await db.user.create({
    data: {
      name: "Айгүл Сатыбалдиева",
      login: "jury1",
      passwordHash: hashDefault,
      role: "JURY",
      schoolId: schools.s1,
      juryCategories: { connect: [{ id: cats.eco }, { id: cats.culture }, { id: cats.volunteer }] },
    },
  });
  const jury2 = await db.user.create({
    data: { name: "Бакыт Осмонов", login: "jury2", passwordHash: hashDefault, role: "JURY" },
  });

  // --- Команды ---
  const teamData = [
    ["tulpar", "Тулпар", "s1", "Бирге болсок — бийикке жетебиз", 55],
    ["ala-too", "Ала-Тоо", "s2", "Тоолордой бекем", 50],
    ["jyldyz", "Нарын жылдыздары", "s6", "Жарык чачабыз", 45],
    ["shumkar", "Ак-Шумкар", "s4", "Ар дайым алдыда", 40],
    ["tenir", "Теңир-Тоо", "s5", "Жаштар — келечек", 35],
    ["jany-muun", "Жаңы муун", "s3", "Үйрөнөбүз, жасайбыз", 30],
  ] as const;
  const memberNames = [
    ["Эрлан Токтосунов", "Айпери Жумабекова", "Нурсултан Абдыкадыров"],
    ["Бермет Касымова", "Адилет Мамытов", "Сезим Орозбекова"],
    ["Тилек Алымбеков", "Жибек Сыдыкова", "Байэл Турдубаев"],
    ["Элнура Беков", "Азамат Сариев", "Аруужан Кадырова"],
    ["Нуржигит Эсенов", "Айдана Мурзакматова", "Эмир Асанов"],
    ["Самара Жээнбекова", "Мирлан Чыныбеков", "Калыс Шаршеналиев"],
  ];
  const teams: { id: string; key: string; captainId: string; memberIds: string[] }[] = [];
  for (const [i, [key, name, school, motto, ageDays]] of teamData.entries()) {
    const team = await db.team.create({
      data: { name, motto, schoolId: schools[school], createdAt: daysAgo(ageDays), membersCanSubmit: i % 2 === 0 },
    });
    const [capName, ...rest] = memberNames[i];
    const captain = await db.user.create({
      data: { name: capName, login: `cap${i + 1}`, passwordHash: hashDefault, role: "CAPTAIN", teamId: team.id, grade: 10 },
    });
    const memberIds: string[] = [];
    for (const [j, mName] of rest.entries()) {
      const m = await db.user.create({
        data: {
          name: mName,
          login: `mem${i + 1}${String.fromCharCode(97 + j)}`,
          passwordHash: hashDefault,
          role: "MEMBER",
          teamId: team.id,
          grade: 8 + j,
        },
      });
      memberIds.push(m.id);
    }
    await db.team.update({ where: { id: team.id }, data: { captainId: captain.id } });
    teams.push({ id: team.id, key, captainId: captain.id, memberIds });
  }

  // --- Задания (6 с дедлайном, 6 открытых) ---
  type T = {
    key: string; ky: string; ru: string; dKy: string; dRu: string; cat: string; level: string;
    kind: "DEADLINE" | "OPEN"; start: number; end?: number; max?: number; minPhotos?: number; video?: boolean;
    audience?: "ALL" | "SCHOOLS" | "PARLIAMENTS" | "DISTRICT"; district?: string;
  };
  const taskData: T[] = [
    { key: "clean", ky: "Нарын дарыясынын жээгин тазалоо", ru: "Уборка берега реки Нарын", dKy: "Командаңар менен дарыянын жээгиндеги 200 метр аймакты таштандыдан тазалагыла. Чогултулган таштандыны сорттоп, жергиликтүү айыл өкмөтү менен чыгарууну уюштургула.", dRu: "Очистите вместе с командой 200 метров берега реки от мусора. Рассортируйте собранное и договоритесь с айыл окмоту о вывозе.", cat: "eco", level: "medium", kind: "DEADLINE", start: 40, end: 5, minPhotos: 3 },
    { key: "trees", ky: "Мектеп аянтына 10 көчөт отургузуу", ru: "Посадить 10 саженцев у школы", dKy: "Мектептин аянтына же айылдын көчөсүнө жок дегенде 10 көчөт отургузуп, бир ай бою сугарып тургула.", dRu: "Посадите не менее 10 саженцев у школы или на улице села и поливайте их в течение месяца.", cat: "eco", level: "hard", kind: "DEADLINE", start: 30, end: 20, minPhotos: 4 },
    { key: "marathon", ky: "Үй-бүлөлүк эстафета", ru: "Семейная эстафета", dKy: "Окуучулар жана ата-энелер катышкан спорттук эстафета өткөргүлө. Жок дегенде 4 команда катышсын.", dRu: "Проведите спортивную эстафету с участием учеников и родителей. Не менее 4 команд.", cat: "sport", level: "medium", kind: "DEADLINE", start: 20, end: 12, minPhotos: 3 },
    { key: "debate", ky: "Райондук дебат турнири", ru: "Районный турнир дебатов", dKy: "Райондогу мектептердин ортосунда жаштар саясаты боюнча дебат уюштургула. Видео тиркегиле.", dRu: "Организуйте дебаты между школами района на тему молодёжной политики. Приложите видео.", cat: "edu", level: "challenge", kind: "DEADLINE", start: 15, end: 30, minPhotos: 2, video: true, audience: "PARLIAMENTS" },
    { key: "winter-help", ky: "Карыяларга кышкы жардам", ru: "Зимняя помощь пожилым", dKy: "Жалгыз жашаган карыяларга отун ташууга, кар күрөөгө жардам бергиле.", dRu: "Помогите одиноким пожилым людям с дровами и уборкой снега.", cat: "volunteer", level: "medium", kind: "DEADLINE", start: 10, end: 45, minPhotos: 2 },
    { key: "photo-contest", ky: "«Менин Нарыным» фотокоштоо", ru: "Фотопроект «Мой Нарын»", dKy: "Нарын облусунун жаратылышы жана адамдары тууралуу 10 сүрөттөн турган серия даярдагыла.", dRu: "Подготовьте серию из 10 фотографий о природе и людях Нарынской области.", cat: "media", level: "easy", kind: "DEADLINE", start: 50, end: -3, minPhotos: 5 },
    { key: "manas", ky: "«Манас» эпосунан үзүндү айтуу", ru: "Исполнение отрывка эпоса «Манас»", dKy: "Команданын бир мүчөсү «Манас» эпосунан 5 мүнөттүк үзүндү айтсын. Видео шилтемеси милдеттүү.", dRu: "Один из участников исполняет 5‑минутный отрывок эпоса «Манас». Ссылка на видео обязательна.", cat: "culture", level: "hard", kind: "OPEN", start: 55, minPhotos: 1, video: true },
    { key: "library", ky: "Мектеп китепканасына 20 китеп чогултуу", ru: "Собрать 20 книг для школьной библиотеки", dKy: "Кыргыз тилиндеги балдар китептерин чогултуп, китепканага тапшыргыла.", dRu: "Соберите детские книги на кыргызском языке и передайте их в библиотеку.", cat: "edu", level: "easy", kind: "OPEN", start: 55, minPhotos: 1, max: 3 },
    { key: "morning-run", ky: "Эртең мененки чуркоо — 30 күн", ru: "Утренняя пробежка — 30 дней", dKy: "Команда 30 күн катары менен эртең менен чуркасын. Ар бир жуманын сүрөтүн тиркегиле.", dRu: "Команда бегает по утрам 30 дней подряд. Приложите фото за каждую неделю.", cat: "sport", level: "challenge", kind: "OPEN", start: 50, minPhotos: 4 },
    { key: "podcast", ky: "Жаштар тууралуу подкаст", ru: "Подкаст о молодёжи", dKy: "Айылыңардын жаштары тууралуу 10 мүнөттүк подкаст жаздыргыла.", dRu: "Запишите 10‑минутный подкаст о молодёжи вашего села.", cat: "media", level: "medium", kind: "OPEN", start: 45, minPhotos: 1, video: true },
    { key: "felt", ky: "Ата-бабалардын өнөрү: шырдак", ru: "Ремесло предков: шырдак", dKy: "Чеберден шырдак жасоону үйрөнүп, кичинекей шырдак жасагыла.", dRu: "Научитесь у мастера делать шырдак и сделайте небольшой шырдак сами.", cat: "culture", level: "medium", kind: "OPEN", start: 40, minPhotos: 3, audience: "SCHOOLS" },
    { key: "city-clean", ky: "Нарын шаарындагы сенбилик", ru: "Субботник в городе Нарын", dKy: "Шаардын паркында сенбилик уюштургула.", dRu: "Организуйте субботник в городском парке.", cat: "volunteer", level: "easy", kind: "OPEN", start: 35, minPhotos: 2, max: 2, audience: "DISTRICT", district: "naryn-city" },
  ];
  const tasks: Record<string, { id: string; points: number }> = {};
  for (const t of taskData) {
    const lvl = levels[t.level];
    const task = await db.task.create({
      data: {
        titleKy: t.ky, titleRu: t.ru, descriptionKy: t.dKy, descriptionRu: t.dRu,
        categoryId: cats[t.cat], levelId: lvl.id, points: lvl.points, kind: t.kind,
        startsAt: daysAgo(t.start), endsAt: t.end !== undefined ? daysAhead(t.end) : null,
        maxCompletions: t.max ?? 1, audience: t.audience ?? "ALL",
        districtId: t.district ? districts[t.district] : null,
        requireText: true, requirePhoto: true, requireVideo: !!t.video, minPhotos: t.minPhotos ?? 1,
        status: t.end !== undefined && t.end < 0 ? "FINISHED" : "PUBLISHED", seasonId: season.id,
      },
    });
    tasks[t.key] = { id: task.id, points: lvl.points };
  }

  // --- Отчёты и баллы: несколько недель истории, чтобы было видно «изменение за неделю» ---
  type S = { team: number; task: string; ago: number; status: "ACCEPTED" | "PENDING" | "NEEDS_REVISION"; partial?: number; bonus?: boolean; reviewer?: string; text: string; pub?: boolean };
  const subs: S[] = [
    { team: 0, task: "photo-contest", ago: 40, status: "ACCEPTED", bonus: true, reviewer: jury2.id, text: "Ат-Башы өрөөнүнүн 10 сүрөтү: жайлоо, малчылар, Таш-Рабат.", pub: true },
    { team: 1, task: "photo-contest", ago: 38, status: "ACCEPTED", bonus: true, reviewer: jury1.id, text: "Ак-Талаадагы күз мезгили — 10 сүрөт.", pub: true },
    { team: 2, task: "library", ago: 30, status: "ACCEPTED", bonus: true, reviewer: jury2.id, text: "27 китеп чогултулуп, №3 гимназиянын китепканасына берилди.", pub: true },
    { team: 0, task: "clean", ago: 20, status: "ACCEPTED", bonus: true, reviewer: jury2.id, text: "250 метр жээк тазаланды, 38 кап таштанды чыгарылды.", pub: true },
    { team: 3, task: "marathon", ago: 12, status: "ACCEPTED", bonus: true, reviewer: jury2.id, text: "6 команда катышты, 48 адам.", pub: true },
    { team: 1, task: "clean", ago: 9, status: "ACCEPTED", partial: 20, bonus: true, reviewer: jury1.id, text: "150 метр тазаланды.", pub: false },
    { team: 4, task: "felt", ago: 6, status: "ACCEPTED", bonus: true, reviewer: jury1.id, text: "Чебер апа менен 3 күн иштеп, 60×60 см шырдак жасадык.", pub: true },
    { team: 2, task: "city-clean", ago: 4, status: "ACCEPTED", bonus: true, reviewer: jury1.id, text: "Борбордук паркта 40 окуучу сенбилик өткөрдү.", pub: true },
    { team: 5, task: "library", ago: 3, status: "ACCEPTED", bonus: true, reviewer: jury2.id, text: "Чаек айылынан 22 китеп.", pub: true },
    { team: 3, task: "trees", ago: 7, status: "PENDING", text: "12 көчөт отургузулду, сүрөттөр тиркелди." },
    { team: 5, task: "winter-help", ago: 1, status: "PENDING", text: "4 карыяга отун ташып бердик." },
    { team: 4, task: "photo-contest", ago: 20, status: "NEEDS_REVISION", reviewer: jury2.id, text: "Сүрөттөр." },
  ];
  // Демо-фото для части отчётов (только локально: копируем фикстуры в public/uploads/seed)
  const seedDir = path.join(process.cwd(), "public", "uploads", "seed");
  mkdirSync(seedDir, { recursive: true });
  const demoPhotos = ["photo1.jpg", "photo2.jpg"].map((f) => {
    const src = path.join(process.cwd(), "e2e", "fixtures", f);
    copyFileSync(src, path.join(seedDir, f));
    return { url: `/uploads/seed/${f}`, key: `seed/${f}`, sha256: createHash("sha256").update(readFileSync(src)).digest("hex"), size: statSync(src).size };
  });
  let photoTurn = 0;
  const acceptedPerTask: Record<string, number> = {};
  for (const s of subs) {
    const team = teams[s.team];
    const task = tasks[s.task];
    const submittedAt = daysAgo(s.ago);
    const reviewedAt = s.status === "PENDING" ? null : new Date(submittedAt.getTime() + DAY / 2);
    const awarded = s.status === "ACCEPTED" ? (s.partial ?? task.points) : null;
    const sub = await db.submission.create({
      data: {
        taskId: task.id, teamId: team.id, authorId: team.captainId, text: s.text, status: s.status,
        reviewerId: s.reviewer ?? null,
        reviewComment: s.partial ? "Жээктин бир бөлүгү гана тазаланган." : s.status === "NEEDS_REVISION" ? "Сүрөттөр жетишсиз — 5 сүрөт керек." : null,
        awardedPoints: awarded, allowPublic: !!s.pub, submittedAt, reviewedAt,
      },
    });
    if (s.pub && subs.indexOf(s) % 2 === 1) {
      const ph = demoPhotos[photoTurn++ % demoPhotos.length];
      await db.submissionFile.create({ data: { submissionId: sub.id, url: ph.url, storageKey: ph.key, sha256: ph.sha256, sizeBytes: ph.size } });
    }
    if (s.status === "ACCEPTED" && awarded) {
      const before = acceptedPerTask[s.task] ?? 0;
      acceptedPerTask[s.task] = before + 1;
      await db.pointsEntry.create({
        data: { teamId: team.id, seasonId: season.id, submissionId: sub.id, amount: awarded, reason: "submission.accepted", createdById: s.reviewer!, createdAt: reviewedAt! },
      });
      if (s.bonus && before < 3) {
        await db.pointsEntry.create({
          data: { teamId: team.id, seasonId: season.id, submissionId: sub.id, amount: Math.max(1, Math.round(awarded * 0.1)), reason: "submission.speedBonus", createdById: s.reviewer!, createdAt: reviewedAt! },
        });
      }
    }
  }
  // Ручное начисление от admin
  await db.pointsEntry.create({
    data: { teamId: teams[2].id, seasonId: season.id, amount: 15, reason: "Облустук жаштар форумуна активдүү катышканы үчүн", createdById: admin.id, createdAt: daysAgo(2) },
  });

  // --- Новости ---
  await db.news.createMany({
    data: [
      { titleKy: "2026–2027 сезону башталды", titleRu: "Стартовал сезон 2026–2027", bodyKy: "Нарын облусунун 6 районунан командалар катышат. Тапшырмалар ар жума сайын жаңыланат.", bodyRu: "Участвуют команды из 6 районов Нарынской области. Задания обновляются каждую неделю.", publishedAt: daysAgo(58) },
      { titleKy: "Жаңы категория: Медиа", titleRu: "Новая категория: Медиа", bodyKy: "Подкаст жана фото тапшырмалары кошулду.", bodyRu: "Добавлены задания по подкастам и фотографии.", publishedAt: daysAgo(30) },
      { titleKy: "Калыстар тобу толукталды", titleRu: "Жюри пополнилось", bodyKy: "Отчётторду эми эки калыс текшерет — жооп тезирээк келет.", bodyRu: "Отчёты теперь проверяют двое членов жюри — ответ придёт быстрее.", publishedAt: daysAgo(10) },
    ],
  });

  await db.page.createMany({
    data: [
      {
        slug: "about",
        bodyKy: "«ЖМП долбоору» — Нарын облусунун мектептери жана мектеп парламенттери үчүн жаштар саясаты боюнча мелдеш. Командалар коомго пайдалуу тапшырмаларды аткарып, отчёт жөнөтөт, калыстар текшерип упай берет.\n\nМаксат — жаштардын демилгесин колдоо, райондорду бириктирүү жана жакшы иштерди көпчүлүккө көрсөтүү.",
        bodyRu: "«ЖМП долбоору» — соревнование по молодёжной политике для школ и школьных парламентов Нарынской области. Команды выполняют общественно полезные задания, отправляют отчёты, жюри проверяет и начисляет баллы.\n\nЦель — поддержать инициативу молодёжи, объединить районы и показать хорошие дела.",
      },
    ],
  });

  // --- Значки: справочник и выдача по тем же правилам, что и при проверке ---
  await db.badge.createMany({
    data: [
      { code: "first_task", nameKy: "Биринчи кадам", nameRu: "Первый шаг", descriptionKy: "Биринчи тапшырма кабыл алынды", descriptionRu: "Принято первое задание", icon: "step" },
      { code: "five_tasks", nameKy: "Беш жылдыз", nameRu: "Пять звёзд", descriptionKy: "5 тапшырма кабыл алынды", descriptionRu: "Принято 5 заданий", icon: "star" },
      { code: "all_categories", nameKy: "Ар тараптуу", nameRu: "Разносторонние", descriptionKy: "Бардык категориялардан тапшырма аткарылды", descriptionRu: "Выполнены задания всех категорий", icon: "compass" },
      { code: "speedster", nameKy: "Шамдагай", nameRu: "Быстрые", descriptionKy: "3 жолу ылдамдык бонусун алды", descriptionRu: "3 раза получили бонус за скорость", icon: "bolt" },
    ],
  });

  const badgeRows = await db.badge.findMany();
  const categoriesTotal = await db.category.count({ where: { tasks: { some: { status: { in: ["PUBLISHED", "FINISHED"] } } } } });
  let awarded = 0;
  for (const team of await db.team.findMany({ select: { id: true } })) {
    const accepted = await db.submission.findMany({
      where: { teamId: team.id, status: "ACCEPTED" },
      select: { reviewedAt: true, task: { select: { categoryId: true } } },
    });
    const speedBonuses = await db.pointsEntry.count({
      where: { teamId: team.id, reason: "submission.speedBonus", reversesId: null, reversedBy: { is: null } },
    });
    const codes = earnedBadges({
      accepted: accepted.length,
      categoriesDone: new Set(accepted.map((a) => a.task.categoryId)).size,
      categoriesTotal,
      speedBonuses,
    });
    const last = accepted.reduce((m, a) => (a.reviewedAt && a.reviewedAt > m ? a.reviewedAt : m), daysAgo(30));
    for (const code of codes) {
      const badge = badgeRows.find((b) => b.code === code);
      if (!badge) continue;
      await db.teamBadge.create({ data: { teamId: team.id, badgeId: badge.id, awardedAt: last } });
      awarded++;
    }
  }

  // Локальный кеш данных Next (unstable_cache) хранит рейтинг до пересева — сбрасываем,
  // иначе dev-сервер показывает команды, которых уже нет в базе.
  for (const dir of [".next/cache/fetch-cache", ".next/dev/cache/fetch-cache"]) {
    rmSync(path.join(process.cwd(), dir), { recursive: true, force: true });
  }

  console.log(`Seed OK: ${teams.length} teams, ${Object.keys(tasks).length} tasks, ${subs.length} submissions, ${awarded} badges.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
