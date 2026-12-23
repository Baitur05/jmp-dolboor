"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { generatePassword, hashPassword } from "@/lib/password";
import { canManageTeam } from "@/lib/permissions";
import { TAGS } from "@/lib/queries/rating";
import { cleanText } from "@/lib/sanitize";
import { AuthError, requireRole } from "@/lib/session";
import { removeUnusedFiles } from "@/lib/services/uploads";
import { storage } from "@/lib/storage";
import { slugify } from "@/lib/translit";
import { logoFileSchema, verifyUpload } from "@/lib/uploads";

export type TeamResult =
  | { ok: true; credentials?: { login: string; password: string; name: string } }
  | { ok: false; error: "UNAUTHENTICATED" | "FORBIDDEN" | "INVALID" | "NOT_FOUND" };

/** Капитан своей команды (или admin). */
async function requireCaptain(teamId: string) {
  const actor = await requireRole("CAPTAIN", "ADMIN");
  const team = await db.team.findUnique({ where: { id: teamId } });
  if (!team || !canManageTeam(actor, team)) throw new AuthError("FORBIDDEN");
  return { actor, team };
}

function fail(e: unknown): TeamResult {
  if (e instanceof AuthError) return { ok: false, error: e.code };
  throw e;
}

function refresh() {
  revalidatePath("/[locale]/cabinet", "layout");
  revalidateTag(TAGS.teams, "max");
  revalidateTag(TAGS.rating, "max");
}

const profileSchema = z.object({
  teamId: z.string().min(1).max(40),
  motto: z.string().max(120),
  membersCanSubmit: z.boolean(),
  logo: logoFileSchema.nullable().optional(),
});

export async function updateTeamProfile(input: z.infer<typeof profileSchema>): Promise<TeamResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  try {
    const { actor, team } = await requireCaptain(parsed.data.teamId);
    const logo = parsed.data.logo;
    if (logo && (!verifyUpload(logo, actor.id) || !logo.key.startsWith(`logos/${team.id.toLowerCase()}/`))) {
      return { ok: false, error: "INVALID" };
    }
    await db.$transaction(async (tx) => {
      const after = await tx.team.update({
        where: { id: team.id },
        data: {
          motto: cleanText(parsed.data.motto) || null,
          membersCanSubmit: parsed.data.membersCanSubmit,
          ...(logo ? { logoUrl: logo.url } : {}),
        },
      });
      await audit(tx, {
        userId: actor.id,
        action: "team.profile",
        entity: "Team",
        entityId: team.id,
        before: { motto: team.motto, membersCanSubmit: team.membersCanSubmit, logoUrl: team.logoUrl },
        after: { motto: after.motto, membersCanSubmit: after.membersCanSubmit, logoUrl: after.logoUrl },
      });
    });
    // Прежний логотип больше не нужен
    const oldKey = logo && team.logoUrl?.match(/logos\/[a-z0-9]+\/[a-f0-9]{64}\.(jpg|png|webp)$/)?.[0];
    if (oldKey) after(() => removeUnusedFiles(db, storage(), [oldKey]).catch((e) => console.error("logo cleanup", e)));
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const memberSchema = z.object({
  teamId: z.string().min(1).max(40),
  name: z.string().trim().min(3).max(80),
  grade: z.number().int().min(1).max(11).nullable(),
});

/** Новый участник: логин генерируется из названия команды, пароль показывается один раз. */
export async function addMember(input: z.infer<typeof memberSchema>): Promise<TeamResult> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  try {
    const { actor, team } = await requireCaptain(parsed.data.teamId);
    const base = slugify(team.name);
    let login = "";
    for (let i = 1; i < 500; i++) {
      const candidate = `${base}${String(i).padStart(2, "0")}`;
      if (!(await db.user.findUnique({ where: { login: candidate }, select: { id: true } }))) {
        login = candidate;
        break;
      }
    }
    if (!login) return { ok: false, error: "INVALID" };
    const password = generatePassword();
    const name = cleanText(parsed.data.name);
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, login, passwordHash: await hashPassword(password), role: "MEMBER", teamId: team.id, grade: parsed.data.grade },
      });
      await audit(tx, { userId: actor.id, action: "team.member.add", entity: "User", entityId: user.id, after: { name, login, teamId: team.id } });
    });
    refresh();
    return { ok: true, credentials: { login, password, name } };
  } catch (e) {
    return fail(e);
  }
}

const memberRef = z.object({ teamId: z.string().min(1).max(40), userId: z.string().min(1).max(40) });

export async function removeMember(input: z.infer<typeof memberRef>): Promise<TeamResult> {
  const parsed = memberRef.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  try {
    const { actor, team } = await requireCaptain(parsed.data.teamId);
    const user = await db.user.findUnique({ where: { id: parsed.data.userId } });
    if (!user || user.teamId !== team.id || user.id === team.captainId) return { ok: false, error: "NOT_FOUND" };
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { teamId: null, isActive: false } });
      await audit(tx, {
        userId: actor.id,
        action: "team.member.remove",
        entity: "User",
        entityId: user.id,
        before: { teamId: team.id, isActive: user.isActive },
        after: { teamId: null, isActive: false },
      });
    });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function resetMemberPassword(input: z.infer<typeof memberRef>): Promise<TeamResult> {
  const parsed = memberRef.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  try {
    const { actor, team } = await requireCaptain(parsed.data.teamId);
    const user = await db.user.findUnique({ where: { id: parsed.data.userId } });
    if (!user || user.teamId !== team.id || user.id === actor.id) return { ok: false, error: "NOT_FOUND" };
    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    await db.$transaction(async (tx) => {
      // Новая версия сессии: кто уже вошёл со старым паролем, выходит сразу
      await tx.user.update({ where: { id: user.id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
      await audit(tx, { userId: actor.id, action: "user.password.reset", entity: "User", entityId: user.id });
    });
    return { ok: true, credentials: { login: user.login, password, name: user.name } };
  } catch (e) {
    return fail(e);
  }
}

export async function markNotificationsRead(): Promise<TeamResult> {
  try {
    const actor = await requireRole("MEMBER", "CAPTAIN");
    if (!actor.teamId) return { ok: false, error: "FORBIDDEN" };
    await db.notification.updateMany({ where: { teamId: actor.teamId, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/[locale]/cabinet", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
