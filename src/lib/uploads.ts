import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// Приходит уже сжатое в браузере фото (до 1,5 МБ); 4 МБ — с запасом и ниже лимита запроса Vercel (4,5 МБ)
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTOS = 10;

export type ImageType = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/**
 * Тип определяем по сигнатуре файла, а не по имени/заголовку от клиента.
 * HEIC конвертируется в JPEG в браузере, поэтому на сервер принимаем только JPEG/PNG/WebP.
 */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { mime: "image/png", ext: "png" };
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export function sha256Hex(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

export type UploadedFile = { key: string; url: string; sha256: string; size: number };

function payload(f: UploadedFile, userId: string) {
  return `${f.key}|${f.url}|${f.sha256}|${f.size}|${userId}`;
}

/** Подпись: server action доверяет только файлам, загруженным через наш /api/upload этим пользователем. */
export function signUpload(f: UploadedFile, userId: string) {
  return createHmac("sha256", secret()).update(payload(f, userId)).digest("hex");
}

export function verifyUpload(f: UploadedFile & { token: string }, userId: string) {
  const expected = Buffer.from(signUpload(f, userId), "hex");
  const got = Buffer.from(f.token, "hex");
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export const uploadedFileSchema = z.object({
  key: z.string().regex(/^submissions\/[a-z0-9]+\/[a-f0-9]{64}\.(jpg|png|webp)$/),
  url: z.string().min(1).max(500),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  size: z.number().int().positive().max(MAX_PHOTO_BYTES),
  token: z.string().regex(/^[a-f0-9]{64}$/),
});

export const logoFileSchema = uploadedFileSchema.extend({
  key: z.string().regex(/^logos\/[a-z0-9]+\/[a-f0-9]{64}\.(jpg|png|webp)$/),
});
