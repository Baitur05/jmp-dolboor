import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/session";

export type Credentials = { name: string; login: string; password: string; team?: string };

/** Состояние формы админки (useActionState). */
export type FormState = {
  ok?: boolean;
  error?: string;
  /** Пароли показываются один раз — только в ответе, никогда в URL. */
  credentials?: Credentials[];
  /** Файл для скачивания (экспорт, логины). */
  download?: { filename: string; mime: string; base64: string };
  count?: number;
  /** Ошибки по строкам импорта. */
  issues?: string[];
  at?: number;
} | null;

export class FormError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Ошибки → коды для перевода в admin.errors. Остальное пробрасываем. */
export function toFormError(e: unknown): FormState {
  if (e instanceof AuthError) return { error: e.code };
  if (e instanceof FormError) return { error: e.code };
  if (e instanceof z.ZodError) return { error: "INVALID" };
  const code = (e as { code?: string }).code;
  if (code === "P2002") return { error: "DUPLICATE" };
  if (code === "P2003") return { error: "IN_USE" };
  throw e;
}

export const ok = (extra: Omit<NonNullable<FormState>, "ok"> = {}): FormState => ({ ok: true, at: Date.now(), ...extra });

/** Чтение FormData для zod: пустые строки → undefined, чекбоксы → boolean. */
export function fields(fd: FormData, booleans: string[] = []) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (typeof v !== "string") continue;
    if (k in out) {
      out[k] = ([] as unknown[]).concat(out[k], v);
    } else out[k] = v === "" ? undefined : v;
  }
  for (const b of booleans) out[b] = fd.get(b) === "on" || fd.get(b) === "true";
  return out;
}

export const id = z.string().min(1).max(40);
export const optId = z.string().min(1).max(40).optional().nullable();
export const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
export const text = (min: number, max: number) => z.string().trim().min(min).max(max);
/** Значение datetime-local трактуем как время Бишкека (UTC+6, без перехода на летнее). */
export const bishkekDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/)
  .transform((s) => new Date((s.length === 10 ? `${s}T00:00` : s) + ":00+06:00"));

export function toBishkekInput(d: Date | null | undefined, withTime = true) {
  if (!d) return "";
  const local = new Date(d.getTime() + 6 * 3600 * 1000).toISOString();
  return withTime ? local.slice(0, 16) : local.slice(0, 10);
}
