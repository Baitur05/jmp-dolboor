"use server";

import { CredentialsSignin } from "next-auth";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { canAccessPath, type Role } from "@/lib/permissions";
import { safeNextPath } from "@/lib/safe-redirect";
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
