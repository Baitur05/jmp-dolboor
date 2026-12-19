import "server-only";
import { db } from "./db";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;

/** Ключ ограничения: логин + IP. Храним в БД, чтобы лимит работал на нескольких инстансах. */
export function loginKey(login: string, ip: string) {
  return `${login.toLowerCase()}|${ip}`;
}

export async function isLoginBlocked(key: string, now = new Date()) {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  const failures = await db.loginAttempt.count({
    where: { key, success: false, createdAt: { gte: since } },
  });
  return failures >= LOGIN_MAX_FAILURES;
}

export async function recordLoginAttempt(key: string, success: boolean) {
  await db.loginAttempt.create({ data: { key, success } });
  if (success) {
    // успешный вход сбрасывает счётчик неудач
    await db.loginAttempt.deleteMany({ where: { key, success: false } });
  }
}
