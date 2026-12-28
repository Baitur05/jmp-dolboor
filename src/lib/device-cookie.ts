import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Метка «с этого браузера под этим логином уже входили». Прав не даёт — только отдельный
 * счётчик неудачных попыток: если кто-то в той же сети (Wi-Fi школы — один IP на всех)
 * исчерпал попытки чужого логина, его владелец на своём телефоне всё равно войдёт.
 */
export const DEVICE_COOKIE = "jmp_device";
export const DEVICE_MAX_AGE = 60 * 60 * 24 * 180;

function sign(login: string, id: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`device|${login.toLowerCase()}|${id}`).digest("hex");
}

export function createDeviceCookie(login: string) {
  const id = randomBytes(12).toString("hex");
  return `${id}.${sign(login, id)}`;
}

/** Идентификатор браузера, если метка подлинная и выдана для этого логина. */
export function readDeviceCookie(value: string | null | undefined, login: string): string | null {
  const m = /^([0-9a-f]{24})\.([0-9a-f]{64})$/.exec(value ?? "");
  if (!m) return null;
  const expected = Buffer.from(sign(login, m[1]), "hex");
  return timingSafeEqual(expected, Buffer.from(m[2], "hex")) ? m[1] : null;
}

/** Значение метки из заголовка Cookie (в authorize доступен только Request). */
export function deviceCookieFromHeader(headers: Headers): string | null {
  for (const part of (headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === DEVICE_COOKIE) return value ?? null;
  }
  return null;
}
