import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("пароли", () => {
  it("хеши, созданные прежней библиотекой bcryptjs, подходят", async () => {
    // bcryptjs.hashSync("prezhniy-parol", 4)
    const old = "$2b$04$WArVvQ0dAF8MYk0K3xW2xua3ZKmUzugRR5HYKs3Q/khAzRLQMxBvu";
    expect(await verifyPassword("prezhniy-parol", old)).toBe(true);
    expect(await verifyPassword("drugoy-parol", old)).toBe(false);
  });

  it("массовая проверка не останавливает основной поток", async () => {
    const hash = await hashPassword("secret-123");
    let maxLag = 0;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      maxLag = Math.max(maxLag, now - last);
      last = now;
    }, 5);
    const results = await Promise.all(Array.from({ length: 12 }, () => verifyPassword("secret-123", hash)));
    clearInterval(timer);
    expect(results.every(Boolean)).toBe(true);
    // bcryptjs держал бы поток по 100 мс и дольше на каждый пароль
    expect(maxLag).toBeLessThan(90);
  });

  it("ошибка в одной проверке не занимает место в очереди навсегда", async () => {
    await Promise.allSettled(Array.from({ length: 20 }, () => verifyPassword("x", "не хеш")));
    const hash = await hashPassword("ok-ok-ok");
    expect(await verifyPassword("ok-ok-ok", hash)).toBe(true);
  });
});
