import { randomInt } from "node:crypto";
import { availableParallelism } from "node:os";

const ROUNDS = 12;

/** bcrypt учитывает только первые 72 байта пароля (кириллица — 2 байта на букву). */
export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_MIN_LENGTH = 8;

/**
 * Проверка пароля — ~0,2 с работы процессора. Нативный bcrypt считает её в пуле потоков libuv,
 * поэтому массовый вход не останавливает остальные страницы. Пул общий с файлами, DNS и gzip:
 * занимаем не весь, остальные проверки ждут в очереди.
 */
const POOL_SIZE = Number(process.env.UV_THREADPOOL_SIZE) || 4;
const MAX_PARALLEL = Math.max(1, Math.min(POOL_SIZE - 1, availableParallelism() - 1));

let running = 0;
const queue: (() => void)[] = [];

async function limited<T>(job: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => queue.push(resolve));
  else running++;
  try {
    return await job();
  } finally {
    // Место передаётся следующему в очереди, счётчик при этом не меняется
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}

// Загружается при первом вызове: proxy.ts импортирует auth.ts, но пароли не проверяет
const native = () => import("@node-rs/bcrypt");

export function hashPassword(plain: string): Promise<string> {
  return limited(async () => (await native()).hash(plain, { cost: ROUNDS }));
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return limited(async () => (await native()).verify(plain, hash));
}

/** Читаемый пароль для раздачи командам: без похожих символов (0/O, 1/l). */
export function generatePassword(length = 10) {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  // randomInt равномерный: у остатка от деления байта первые символы выпадали бы чаще
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");
}
