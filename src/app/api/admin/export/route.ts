import { readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { getActiveSeasonRaw, computeRating } from "@/lib/queries/rating";
import { AuthError, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

const typeSchema = z.enum(["rating-xlsx", "rating-pdf", "submissions-xlsx", "teams-xlsx"]);
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function fileResponse(body: Uint8Array, mime: string, filename: string) {
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

async function xlsx(sheet: string, columns: { header: string; key: string; width: number }[], rows: Record<string, unknown>[]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet);
  ws.columns = columns;
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  rows.forEach((r) => ws.addRow(r));
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

function pdf(build: (doc: PDFKit.PDFDocument) => void): Promise<Uint8Array> {
  const fonts = path.join(process.cwd(), "assets", "fonts");
  const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "ЖМП долбоору" } });
  doc.registerFont("regular", readFileSync(path.join(fonts, "GolosText_400Regular.ttf")));
  doc.registerFont("bold", readFileSync(path.join(fonts, "GolosText_700Bold.ttf")));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Uint8Array>((resolve) => doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks)))));
  build(doc);
  doc.end();
  return done;
}

/** Выгрузки только для администратора. Публичных данных учеников — только ФИО. */
export async function GET(req: Request) {
  let actorId: string;
  try {
    actorId = (await requireRole("ADMIN")).id;
  } catch (e) {
    if (e instanceof AuthError) return new Response(null, { status: e.code === "UNAUTHENTICATED" ? 401 : 403 });
    throw e;
  }
  const parsed = typeSchema.safeParse(new URL(req.url).searchParams.get("type"));
  if (!parsed.success) return new Response(null, { status: 400 });
  const type = parsed.data;
  const season = await getActiveSeasonRaw();
  const stamp = new Date().toISOString().slice(0, 10);

  await db.$transaction((tx) => audit(tx, { userId: actorId, action: "export", entity: "Export", entityId: type }));

  if (type === "rating-xlsx" || type === "rating-pdf") {
    const rows = season ? await computeRating(season.id, { mode: "live" }) : [];
    if (type === "rating-xlsx") {
      const body = await xlsx(
        "Рейтинг",
        [
          { header: "Место", key: "rank", width: 8 },
          { header: "Команда", key: "team", width: 30 },
          { header: "Школа", key: "school", width: 40 },
          { header: "Район", key: "district", width: 24 },
          { header: "Баллы", key: "points", width: 10 },
        ],
        rows.map((r) => ({ rank: r.rank, team: r.team.name, school: r.team.school, district: r.team.districtRu, points: r.points })),
      );
      return fileResponse(body, XLSX, `rating-${stamp}.xlsx`);
    }
    const body = await pdf((doc) => {
      doc.font("bold").fontSize(20).text("ЖМП долбоору — рейтинг");
      doc.font("regular").fontSize(11).fillColor("#4a5563").text(`${season?.name ?? ""} · ${new Date().toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" })}`);
      doc.moveDown(1).fillColor("#0d1b2a");
      const col = [48, 90, 300, 470];
      const header = (y: number) => {
        doc.font("bold").fontSize(10);
        ["№", "Команда", "Район", "Баллы"].forEach((h, i) => doc.text(h, col[i], y, { width: i === 3 ? 77 : 200, align: i === 3 ? "right" : "left" }));
      };
      let y = doc.y;
      header(y);
      y += 20;
      doc.font("regular").fontSize(11);
      for (const r of rows) {
        if (y > 780) {
          doc.addPage();
          y = 48;
          header(y);
          y += 20;
          doc.font("regular").fontSize(11);
        }
        doc.text(String(r.rank), col[0], y);
        doc.text(r.team.name, col[1], y, { width: 200 });
        doc.text(r.team.districtRu, col[2], y, { width: 160 });
        doc.font("bold").text(String(r.points), col[3], y, { width: 77, align: "right" }).font("regular");
        y += 22;
      }
    });
    return fileResponse(body, "application/pdf", `rating-${stamp}.pdf`);
  }

  if (type === "submissions-xlsx") {
    const subs = await db.submission.findMany({
      where: season ? { task: { seasonId: season.id } } : {},
      orderBy: { submittedAt: "asc" },
      include: { task: { select: { titleRu: true, points: true } }, team: { select: { name: true } }, reviewer: { select: { name: true } } },
    });
    const body = await xlsx(
      "Отчёты",
      [
        { header: "Дата", key: "date", width: 18 },
        { header: "Команда", key: "team", width: 26 },
        { header: "Задание", key: "task", width: 40 },
        { header: "Статус", key: "status", width: 16 },
        { header: "Баллы", key: "points", width: 10 },
        { header: "Проверил", key: "reviewer", width: 24 },
        { header: "Комментарий", key: "comment", width: 50 },
      ],
      subs.map((s) => ({
        date: s.submittedAt.toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" }),
        team: s.team.name,
        task: s.task.titleRu,
        status: s.status,
        points: s.awardedPoints ?? "",
        reviewer: s.reviewer?.name ?? "",
        comment: s.reviewComment ?? "",
      })),
    );
    return fileResponse(body, XLSX, `submissions-${stamp}.xlsx`);
  }

  const teams = await db.team.findMany({
    orderBy: { name: "asc" },
    include: { school: { include: { district: true } }, captain: { select: { name: true, login: true } }, _count: { select: { members: true } } },
  });
  const body = await xlsx(
    "Команды",
    [
      { header: "Команда", key: "team", width: 28 },
      { header: "Школа", key: "school", width: 40 },
      { header: "Район", key: "district", width: 24 },
      { header: "Капитан", key: "captain", width: 28 },
      { header: "Логин капитана", key: "login", width: 18 },
      { header: "Участников", key: "members", width: 12 },
      { header: "Статус", key: "status", width: 12 },
    ],
    teams.map((t) => ({
      team: t.name,
      school: t.school.name,
      district: t.school.district.nameRu,
      captain: t.captain?.name ?? "",
      login: t.captain?.login ?? "",
      members: t._count.members,
      status: t.status,
    })),
  );
  return fileResponse(body, XLSX, `teams-${stamp}.xlsx`);
}
