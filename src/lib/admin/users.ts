import "server-only";
import type { Tx } from "@/lib/db";
import { generatePassword, hashPassword } from "@/lib/password";
import { slugify } from "@/lib/translit";

/** Свободный логин вида base01, base02… */
export async function uniqueLogin(tx: Tx, raw: string, taken = new Set<string>()) {
  const base = (slugify(raw) || "user").slice(0, 20);
  for (let i = 1; i < 1000; i++) {
    const candidate = `${base}${String(i).padStart(2, "0")}`;
    if (taken.has(candidate)) continue;
    if (!(await tx.user.findUnique({ where: { login: candidate }, select: { id: true } }))) {
      taken.add(candidate);
      return candidate;
    }
  }
  throw new Error("login space exhausted");
}

/** Новый пароль: возвращается открытым один раз, в БД — только хеш. */
export async function newPassword() {
  const password = generatePassword();
  return { password, passwordHash: await hashPassword(password) };
}
