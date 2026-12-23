"use server";

import { CredentialsSignin } from "next-auth";
import { getLocale } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { signIn, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { createDeviceCookie, DEVICE_COOKIE, DEVICE_MAX_AGE, readDeviceCookie } from "@/lib/device-cookie";
import { hashPassword, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, verifyPassword } from "@/lib/password";
import { canAccessPath, isStaff, type Role } from "@/lib/permissions";
import { clearAttempts, reserveAttempt } from "@/lib/ratelimit";
import { safeNextPath } from "@/lib/safe-redirect";
import { AuthError, requireRole } from "@/lib/session";
import { routing } from "@/i18n/routing";

export type LoginState = { error?: "invalid" | "rate_limited" } | undefined;

const schema = z.object({
  login: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
  next: z.string().max(300).optional(),
});

function stripLocale(path: string) {
  for (const l of routing.locales) {
    if (path === `/${l}`) return "/";
    if (path.startsWith(`/${l}/`)) return path.slice(l.length + 1);
  }
  return path;
}

/** Помечает браузер, с которого успешно вошли под этим логином (см. device-cookie.ts). */
async function rememberDevice(login: string) {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  if (readDeviceCookie(jar.get(DEVICE_COOKIE)?.value, login)) return;
  jar.set(DEVICE_COOKIE, createDeviceCookie(login), {
    httpOnly: true,
    sameSite: "lax",
    secure: h.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: DEVICE_MAX_AGE,
  });
}

export async function loginAction(_: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    login: formData.get("login"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) return { error: "invalid" };
  const { login, password, next } = parsed.data;

  try {
    await signIn("credentials", { login, password, redirect: false });
  } catch (e) {
    if (e instanceof CredentialsSignin) {
      return { error: e.code === "rate_limited" ? "rate_limited" : "invalid" };
    }
    throw e;
  }
  await rememberDevice(login);

  const user = await db.user.findUnique({ where: { login: login.toLowerCase() }, select: { role: true } });
  const role = user?.role as Role | undefined;
  const locale = await getLocale();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;

  const requested = safeNextPath(next);
  if (requested && canAccessPath(role, stripLocale(requested))) redirect(requested);
  redirect(`${prefix}${role === "ADMIN" || role === "JURY" ? "/admin" : "/cabinet"}`);
}

export async function logoutAction() {
  const locale = await getLocale();
  await signOut({ redirect: false });
  redirect(locale === routing.defaultLocale ? "/" : `/${locale}`);
}

export type PasswordState = { error?: "UNAUTHENTICATED" | "WRONG_CURRENT" | "TOO_SHORT" | "TOO_LONG" | "MISMATCH" | "SAME" | "rate_limited" } | undefined;

const passwordSchema = z.object({ current: z.string().min(1).max(128), password: z.string().max(200), confirm: z.string().max(200) });

/** Смена своего пароля — для любой роли. Остальные сессии пользователя завершаются, текущая продолжается. */
export async function changePasswordAction(_: PasswordState, formData: FormData): Promise<PasswordState> {
  let actor;
  try {
    actor = await requireRole();
  } catch (e) {
    if (e instanceof AuthError) return { error: "UNAUTHENTICATED" };
    throw e;
  }
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "WRONG_CURRENT" };
  const { current, password, confirm } = parsed.data;
  if (password.length < PASSWORD_MIN_LENGTH) return { error: "TOO_SHORT" };
  if (Buffer.byteLength(password) > PASSWORD_MAX_BYTES) return { error: "TOO_LONG" };
  if (password !== confirm) return { error: "MISMATCH" };
  if (password === current) return { error: "SAME" };

  // Подбор текущего пароля из чужой открытой сессии ограничен так же, как вход
  const key = `password|${actor.id}`;
  if (!(await reserveAttempt(key))) return { error: "rate_limited" };
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { login: true, passwordHash: true } });
  if (!(await verifyPassword(current, user.passwordHash))) return { error: "WRONG_CURRENT" };
  await clearAttempts(key);

  const passwordHash = await hashPassword(password);
  const changed = await db.$transaction(async (tx) => {
    // Условие на старый хеш: если пароль тем временем сбросил администратор, его сброс остаётся в силе
    const { count } = await tx.user.updateMany({
      where: { id: actor.id, passwordHash: user.passwordHash },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    if (count) await audit(tx, { userId: actor.id, action: "user.password.change", entity: "User", entityId: actor.id });
    return count > 0;
  });
  if (!changed) return { error: "WRONG_CURRENT" };

  const locale = await getLocale();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  // Метка до входа: иначе исчерпанный кем-то лимит по IP разорвал бы и текущую сессию
  await rememberDevice(user.login);
  try {
    await signIn("credentials", { login: user.login, password, redirect: false });
  } catch (e) {
    if (e instanceof CredentialsSignin) redirect(`${prefix}/login`);
    throw e;
  }
  redirect(`${prefix}${isStaff(actor) ? "/admin" : "/cabinet"}/account?changed=1`);
}
