/** Лимит попыток под одновременными запросами — на тестовой базе (DATABASE_URL_TEST). */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;

suite("лимит попыток (БД)", () => {
  let db: typeof import("@/lib/db").db;
  let rl: typeof import("@/lib/ratelimit");
  const key = "test-ratelimit|203.0.113.7";

  beforeAll(async () => {
    // Клиент создаётся при импорте — адрес базы подменяем заранее
    vi.stubEnv("DATABASE_URL", url!);
    ({ db } = await import("@/lib/db"));
    rl = await import("@/lib/ratelimit");
  });
  const clean = () => db.loginAttempt.deleteMany({ where: { key: { startsWith: "test-ratelimit" } } });
  beforeEach(async () => {
    await clean();
  });
  afterAll(async () => {
    await clean();
    await db.$disconnect();
  });

  it("из 30 одновременных попыток проходят ровно 5", async () => {
    const results = await Promise.all(Array.from({ length: 30 }, () => rl.reserveAttempt(key)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("успешный вход сбрасывает счётчик, другой ключ не затронут", async () => {
    for (let i = 0; i < 5; i++) expect(await rl.reserveAttempt(key)).toBe(true);
    expect(await rl.reserveAttempt(key)).toBe(false);
    expect(await rl.reserveAttempt("test-ratelimit|other")).toBe(true);
    await rl.clearAttempts(key);
    expect(await rl.reserveAttempt(key)).toBe(true);
  });

  it("через 15 минут попытки снова доступны", async () => {
    const past = new Date(Date.now() - rl.LOGIN_WINDOW_MS - 1000);
    for (let i = 0; i < 5; i++) await rl.reserveAttempt(key, undefined, past);
    expect(await rl.reserveAttempt(key)).toBe(true);
  });
});
