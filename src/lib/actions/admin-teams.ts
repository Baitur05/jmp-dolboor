"use server";

import ExcelJS from "exceljs";
import Papa from "papaparse";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { fields, FormError, id, ok, optId, text, toFormError, type Credentials, type FormState } from "@/lib/admin/form";
import { newPassword, uniqueLogin } from "@/lib/admin/users";
import { audit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { TAGS } from "@/lib/queries/rating";
import { cleanText } from "@/lib/sanitize";
import { requireAdmin } from "@/lib/session";

function refresh() {
  updateTag(TAGS.rating);
  revalidateTag(TAGS.teams, "max");
  revalidateTag(TAGS.feed, "max");
  revalidatePath("/[locale]/admin", "layout");
  revalidatePath("/[locale]/cabinet", "layout");
}

const name = text(2, 80).transform((s) => cleanText(s));

/** Команда + капитан в одной транзакции. */
async function createTeamWithCaptain(tx: Tx, actorId: string, input: { team: string; schoolId: string; captain: string }, taken: Set<string>) {
  const login = await uniqueLogin(tx, input.team, taken);
  const { password, passwordHash } = await newPassword();
  const team = await tx.team.create({ data: { name: input.team, schoolId: input.schoolId } });
  const captain = await tx.user.create({
    data: { name: input.captain, login, passwordHash, role: "CAPTAIN", teamId: team.id, schoolId: input.schoolId },
  });
  await tx.team.update({ where: { id: team.id }, data: { captainId: captain.id } });
  await audit(tx, { userId: actorId, action: "team.create", entity: "Team", entityId: team.id, after: { name: input.team, schoolId: input.schoolId, captain: input.captain, login } });
  return { name: input.captain, login, password, team: input.team } satisfies Credentials;
}

export async function createTeamAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ team: name, schoolId: id, captain: name }).parse(fields(fd));
    const cred = await db.$transaction((tx) => createTeamWithCaptain(tx, actor.id, input, new Set()));
    refresh();
    return ok({ credentials: [cred] });
  } catch (e) {
    return toFormError(e);
  }
}

export async function updateTeamAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z
      .object({ id, name, schoolId: id, status: z.enum(["ACTIVE", "BLOCKED"]), membersCanSubmit: z.boolean() })
      .parse(fields(fd, ["membersCanSubmit"]));
    await db.$transaction(async (tx) => {
      const before = await tx.team.findUnique({ where: { id: input.id } });
      if (!before) throw new FormError("NOT_FOUND");
      const { id: teamId, ...data } = input;
      await tx.team.update({ where: { id: teamId }, data });
      await audit(tx, {
        userId: actor.id,
        action: "team.update",
        entity: "Team",
        entityId: teamId,
        before: { name: before.name, schoolId: before.schoolId, status: before.status, membersCanSubmit: before.membersCanSubmit },
        after: data,
      });
    });
    refresh();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/** Новый пароль любому пользователю, кроме себя (свой — в разделе «Мой пароль»). Показывается один раз. */
export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ userId: id }).parse(fields(fd));
    if (input.userId === actor.id) throw new FormError("FORBIDDEN");
    const { password, passwordHash } = await newPassword();
    const cred = await db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: input.userId }, include: { team: { select: { name: true } } } });
      if (!user) throw new FormError("NOT_FOUND");
      // Новая версия сессии: кто уже вошёл со старым паролем, выходит сразу
      await tx.user.update({ where: { id: user.id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
      await audit(tx, { userId: actor.id, action: "user.password.reset", entity: "User", entityId: user.id });
      return { name: user.name, login: user.login, password, team: user.team?.name };
    });
    return ok({ credentials: [cred] });
  } catch (e) {
    return toFormError(e);
  }
}

export async function setUserActiveAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ userId: id, active: z.enum(["1", "0"]) }).parse(fields(fd));
    if (input.userId === actor.id) throw new FormError("FORBIDDEN");
    await db.$transaction(async (tx) => {
      const isActive = input.active === "1";
      await tx.user.update({ where: { id: input.userId }, data: { isActive } });
      await audit(tx, { userId: actor.id, action: isActive ? "user.activate" : "user.deactivate", entity: "User", entityId: input.userId });
    });
    revalidatePath("/[locale]/admin", "layout");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

const asArray = z.preprocess((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]), z.array(id).max(50));

export async function createStaffAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ name, role: z.enum(["JURY", "ADMIN"]), schoolId: optId }).parse(fields(fd));
    const cred = await db.$transaction(async (tx) => {
      const login = await uniqueLogin(tx, input.role === "JURY" ? "jury" : "admin");
      const { password, passwordHash } = await newPassword();
      const user = await tx.user.create({ data: { name: input.name, login, passwordHash, role: input.role, schoolId: input.schoolId ?? null } });
      await audit(tx, { userId: actor.id, action: "user.create", entity: "User", entityId: user.id, after: { name: input.name, login, role: input.role } });
      return { name: input.name, login, password };
    });
    revalidatePath("/[locale]/admin", "layout");
    return ok({ credentials: [cred] });
  } catch (e) {
    return toFormError(e);
  }
}

/** Закрепление жюри: школа (для конфликта интересов), категории, районы. Пусто — все. */
export async function updateJuryAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ userId: id, schoolId: optId, categoryIds: asArray, districtIds: asArray }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: input.userId }, select: { role: true } });
      if (!user || user.role !== "JURY") throw new FormError("NOT_FOUND");
      await tx.user.update({
        where: { id: input.userId },
        data: {
          schoolId: input.schoolId ?? null,
          juryCategories: { set: input.categoryIds.map((x) => ({ id: x })) },
          juryDistricts: { set: input.districtIds.map((x) => ({ id: x })) },
        },
      });
      await audit(tx, { userId: actor.id, action: "user.jury", entity: "User", entityId: input.userId, after: input });
    });
    revalidatePath("/[locale]/admin", "layout");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/* ---------- Импорт команд из CSV / XLSX ---------- */

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const HEADERS = {
  team: ["team", "команда", "команда аты", "команданын аты", "название команды"],
  school: ["school", "школа", "мектеп", "учреждение"],
  district: ["district", "район", "аймак"],
  captain: ["captain", "капитан", "капитан (фио)", "фио капитана"],
  type: ["type", "тип", "түрү"],
} as const;

type Row = Record<keyof typeof HEADERS, string>;

async function readRows(file: File): Promise<string[][]> {
  const buf = Buffer.from(await file.arrayBuffer());
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const rows: string[][] = [];
    ws.eachRow((row) => {
      const values = (row.values as unknown[]).slice(1);
      rows.push(values.map((v) => (v == null ? "" : typeof v === "object" && "text" in (v as object) ? String((v as { text: unknown }).text) : String(v)).trim()));
    });
    return rows;
  }
  const parsed = Papa.parse<string[]>(buf.toString("utf8").replace(/^\uFEFF/, ""), { skipEmptyLines: true });
  return parsed.data.map((r) => r.map((c) => String(c).trim()));
}

function mapHeader(header: string[]) {
  const idx: Partial<Record<keyof typeof HEADERS, number>> = {};
  header.forEach((h, i) => {
    const key = h.toLowerCase().trim();
    for (const [field, names] of Object.entries(HEADERS) as [keyof typeof HEADERS, readonly string[]][]) {
      if (names.includes(key) && idx[field] === undefined) idx[field] = i;
    }
  });
  return idx;
}

async function credentialsXlsx(creds: Credentials[]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Логины");
  ws.columns = [
    { header: "Команда", key: "team", width: 28 },
    { header: "Капитан", key: "name", width: 28 },
    { header: "Логин", key: "login", width: 18 },
    { header: "Пароль", key: "password", width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  creds.forEach((c) => ws.addRow(c));
  return Buffer.from(await wb.xlsx.writeBuffer()).toString("base64");
}

/** Всё или ничего: при ошибке хотя бы в одной строке ничего не создаётся. */
export async function importTeamsAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new FormError("FILE_REQUIRED");
    if (file.size > MAX_IMPORT_BYTES || !/\.(csv|xlsx)$/i.test(file.name)) throw new FormError("BAD_FILE");

    const [header, ...body] = await readRows(file);
    if (!header) throw new FormError("BAD_FILE");
    const idx = mapHeader(header);
    if (idx.team === undefined || idx.school === undefined || idx.district === undefined || idx.captain === undefined) {
      throw new FormError("BAD_HEADER");
    }
    if (body.length === 0 || body.length > 500) throw new FormError("BAD_FILE");

    const districts = await db.district.findMany();
    const byName = new Map<string, string>();
    for (const d of districts) {
      byName.set(d.nameKy.toLowerCase(), d.id);
      byName.set(d.nameRu.toLowerCase(), d.id);
    }
    const issues: string[] = [];
    const rows: (Row & { districtId: string; line: number })[] = [];
    body.forEach((r, i) => {
      const line = i + 2;
      const get = (k: keyof typeof HEADERS) => (idx[k] === undefined ? "" : cleanText(r[idx[k]!] ?? ""));
      const row = { team: get("team"), school: get("school"), district: get("district"), captain: get("captain"), type: get("type") };
      if (!row.team && !row.captain && !row.school) return; // пустая строка
      const districtId = byName.get(row.district.toLowerCase());
      if (row.team.length < 2 || row.team.length > 80) issues.push(`${line}: team`);
      else if (row.school.length < 3) issues.push(`${line}: school`);
      else if (!districtId) issues.push(`${line}: district «${row.district}»`);
      else if (row.captain.length < 2 || row.captain.length > 80) issues.push(`${line}: captain`);
      else rows.push({ ...row, districtId, line });
    });
    if (issues.length) return { error: "IMPORT_ROWS", issues: issues.slice(0, 30) };

    const creds = await db.$transaction(
      async (tx) => {
        const taken = new Set<string>();
        const out: Credentials[] = [];
        for (const r of rows) {
          const type = /парл/i.test(r.type) || /parl/i.test(r.type) ? "PARLIAMENT" : "SCHOOL";
          const school =
            (await tx.school.findFirst({ where: { name: { equals: r.school, mode: "insensitive" }, districtId: r.districtId } })) ??
            (await tx.school.create({ data: { name: r.school, districtId: r.districtId, type } }));
          out.push(await createTeamWithCaptain(tx, actor.id, { team: r.team, schoolId: school.id, captain: r.captain }, taken));
        }
        await audit(tx, { userId: actor.id, action: "import.teams", entity: "Import", entityId: file.name.slice(0, 40), after: { count: out.length } });
        return out;
      },
      { timeout: 60_000 },
    );
    refresh();
    return ok({
      count: creds.length,
      credentials: creds,
      download: {
        filename: "logins.xlsx",
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        base64: await credentialsXlsx(creds),
      },
    });
  } catch (e) {
    return toFormError(e);
  }
}

