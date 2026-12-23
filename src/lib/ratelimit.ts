import "server-only";
import { db } from "./db";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;
export const CONTACT_MAX_MESSAGES = 3;

/**
 * Ключ ограничения: логин + IP, а если с этого браузера уже входили под этим логином —
 * логин + браузер (см. device-cookie.ts). Храним в БД, чтобы лимит работал на нескольких инстансах.
 */
export function loginKey(login: string, ip: string, device?: string | null) {
  return `${login.toLowerCase()}|${device ? `device:${device}` : ip}`;
}

/**
 * Занимает попытку ДО проверки: запись создаётся сразу, под блокировкой по ключу.
 * Одновременные запросы становятся в очередь и видят попытки друг друга,
 * поэтому пачкой запросов лимит не обойти. false — лимит исчерпан.
 *
 * Попытка считается неудачной, пока не вызван clearAttempts.
 */
export async function reserveAttempt(key: string, max = LOGIN_MAX_FAILURES, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      const used = await tx.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } });
      if (used >= max) return false;
      await tx.loginAttempt.create({ data: { key, success: false, createdAt: now } });
      return true;
    },
    // При массовом входе транзакции ждут свободное соединение дольше стандартных 2 с
    { maxWait: 15_000, timeout: 15_000 },
  );
}

/** Старше суток записи не нужны: окно лимита — 15 минут. */
const KEEP_MS = 24 * 60 * 60 * 1000;

/** Успешная проверка сбрасывает счётчик неудач. Заодно убираем устаревшие записи всех ключей. */
export async function clearAttempts(key: string) {
  await db.$transaction([
    db.loginAttempt.deleteMany({ where: { key, success: false } }),
    db.loginAttempt.create({ data: { key, success: true } }),
    db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } } }),
  ]);
}
