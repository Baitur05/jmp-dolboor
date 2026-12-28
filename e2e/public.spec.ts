import { expect, test } from "./test";

test.describe("публичные страницы", () => {
  test("главная на кыргызском, переключение на русский", async ({ browser }) => {
    // Браузер с кыргызским языком остаётся на «/» — язык по умолчанию
    const ctx = await browser.newContext({ locale: "ky-KG" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ky");
    await expect(page.getByRole("link", { name: "Рейтинг" }).first()).toBeVisible();
    await page.goto("/ru");
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(page.getByRole("heading", { level: 1, name: "Школа добрых дел Нарына" })).toBeVisible();
    await ctx.close();
  });

  test("браузер на русском сразу получает русскую версию", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ru$/);
  });

  test("рейтинг: лидер, правило равенства, ссылка на экран проектора", async ({ page }) => {
    await page.goto("/ru");
    await expect(page.getByRole("heading", { level: 2, name: "Рейтинг" })).toBeVisible();
    await expect(page.getByText("При равенстве баллов выше команда")).toBeVisible();
    await page.getByRole("link", { name: /Экран для проектора/ }).click();
    await expect(page).toHaveURL(/\/live$/);
    await expect(page.getByRole("heading", { name: "Рейтинг конкурса" })).toBeVisible();
    await expect(page.getByText(/Обновление через \d+ с/)).toBeVisible();
  });

  test("страница команды: только имена, без телефонов и адресов", async ({ page }) => {
    await page.goto("/ru");
    await page.locator('main a[href*="/teams/"]').filter({ hasText: "Тулпар" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Тулпар" })).toBeVisible();
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/\+996|\b0\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/);
    expect(main).not.toMatch(/ул\.|көч\./i);
  });

  test("задания и новости открываются", async ({ page }) => {
    await page.goto("/ru/tasks");
    await expect(page.getByText("Семейная эстафета")).toBeVisible();
    await expect(page.getByText("Собрать 20 книг для школьной библиотеки")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /Экология/ })).toBeVisible();
    await page.getByLabel("Тип").selectOption({ label: "Открытое" });
    await page.getByRole("button", { name: "Фильтр" }).click();
    await expect(page).toHaveURL(/kind=OPEN/);
    await expect(page.getByText("Семейная эстафета")).toHaveCount(0);
    await expect(page.getByText("Собрать 20 книг для школьной библиотеки")).toBeVisible();
    await page.goto("/ru/news");
    await expect(page.getByText("Стартовал сезон 2026–2027")).toBeVisible();
  });

  test("каждая категория с главной открывает свои активные задания", async ({ page }) => {
    await page.goto("/ru");
    const links = page.locator('section[aria-labelledby="categories"] li a');
    const names = await links.getByTestId("category-name").allInnerTexts();
    const examples = await links.getByTestId("category-task").allInnerTexts();
    expect(names.length).toBeGreaterThanOrEqual(6);
    for (const [i, name] of names.entries()) {
      await page.goto("/ru");
      await links.nth(i).click();
      await expect(page).toHaveURL(/\/ru\/tasks\?category=/);
      const rows = page.locator('main li a[href*="/tasks/c"]');
      await expect(rows.first(), name).toBeVisible();
      for (const text of await rows.allInnerTexts()) expect(text, name).toContain(name);
      // Задание, показанное в содержании, есть среди открытых. Без открытых заданий на главной стоит пометка
      if (examples[i] === "Нет открытых заданий") continue;
      await expect(rows.filter({ hasText: examples[i] }), name).toHaveCount(1);
      // Первое задание ещё можно выполнить
      await expect(rows.first(), name).not.toContainText("Срок истёк");
    }
  });

  test("PWA: манифест, service worker, офлайн-страница", async ({ request, page }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
    const sw = await request.get("/sw.js");
    expect(sw.ok()).toBe(true);
    expect(sw.headers()["cache-control"]).toContain("no-cache");
    await page.goto("/ru/offline");
    await expect(page.getByRole("heading", { name: "Нет подключения к интернету" })).toBeVisible();
  });

  test("заголовки безопасности: CSP, HSTS, запрет iframe", async ({ request }) => {
    const res = await request.get("/ru");
    const h = res.headers();
    const csp = h["content-security-policy"];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("экран /live обновляет данные раз в 30 секунд — одним запросом", async ({ page }) => {
    await page.clock.install();
    await page.goto("/ru/live");
    await expect(page.getByText(/Обновление через 30/)).toBeVisible();
    const refreshes: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/ru/live") && r.url().includes("_rsc=")) refreshes.push(r.url());
    });
    await page.clock.runFor(29_000);
    expect(refreshes).toHaveLength(0);
    await page.clock.runFor(2_000);
    await expect.poll(() => refreshes.length).toBe(1);
    await page.waitForTimeout(500);
    expect(refreshes).toHaveLength(1);
  });
});
