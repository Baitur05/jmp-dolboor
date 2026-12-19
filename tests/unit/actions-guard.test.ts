/**
 * Статическая проверка: каждый экспортируемый server action проверяет роль
 * (requireRole / getActor) — ни одно действие не остаётся без проверки.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.resolve(__dirname, "../../src/lib/actions");
// Публичные действия, которым роль не нужна (вход/выход, форма обратной связи).
const PUBLIC_ACTIONS = new Set(["loginAction", "logoutAction", "sendContactMessage"]);

describe("server actions", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
  for (const file of files) {
    const src = readFileSync(path.join(dir, file), "utf8");
    it(`${file} начинается с "use server"`, () => {
      expect(src.trimStart().startsWith('"use server"')).toBe(true);
    });
    const parts = src.split(/export async function /).slice(1);
    for (const part of parts) {
      const name = part.slice(0, part.indexOf("("));
      if (PUBLIC_ACTIONS.has(name)) continue;
      it(`${file}: ${name} проверяет роль`, () => {
        expect(/requireRole\(|requireTeamActor\(|requireCaptain\(|requireStaff\(|requireAdmin\(/.test(part)).toBe(true);
      });
    }
  }
});
