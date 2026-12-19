import { expect, test } from "@playwright/test";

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
    await expect(page.getByText("Школы Нарына соревнуются")).toBeVisible();
    await ctx.close();
  });

  test("браузер на русском сразу получает русскую версию", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ru$/);
  });

  test("рейтинг: лидер, правило равенства, ссылка на экран проектора", async ({ page }) => {
    await page.goto("/ru/rating");
    await expect(page.getByRole("heading", { level: 1, name: "Рейтинг" })).toBeVisible();
    await expect(page.getByText("При равенстве баллов выше команда")).toBeVisible();
    await page.getByRole("link", { name: /Экран для проектора/ }).click();
    await expect(page).toHaveURL(/\/live$/);
    await expect(page.getByRole("heading", { name: "Рейтинг конкурса" })).toBeVisible();
    await expect(page.getByText(/Обновление через \d+ с/)).toBeVisible();
  });

  test("страница команды: только имена, без телефонов и адресов", async ({ page }) => {
    await page.goto("/ru/rating");
    await page.getByRole("link", { name: /Тулпар/ }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Тулпар" })).toBeVisible();
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/\+996|\b0\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/);
    expect(main).not.toMatch(/ул\.|көч\./i);
  });

  test("задания и новости открываются", async ({ page }) => {
    await page.goto("/ru/tasks");
    await expect(page.getByText("Семейная эстафета")).toBeVisible();
    await page.getByRole("tab", { name: /Открытые/ }).click();
    await expect(page.getByText("Собрать 20 книг для школьной библиотеки")).toBeVisible();
    await page.goto("/ru/news");
    await expect(page.getByText("Стартовал сезон 2026–2027")).toBeVisible();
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
});
