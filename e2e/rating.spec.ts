import { expect, test } from "./test";

test.describe("рейтинг на главной", () => {
  test("текущий сезон: все места одним списком, без кубков", async ({ page }) => {
    await page.goto("/ru");
    const rows = page.locator("tr[data-points]");
    await expect(rows).toHaveCount(6);
    const points = await rows.evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.points)));
    expect(points).toEqual([...points].sort((a, b) => b - a));
    await expect(rows.first()).toContainText("Тулпар");
    await expect(rows.locator('img[src*="place-"]')).toHaveCount(0);
    await expect(rows.filter({ hasText: "Ала-Тоо" })).toContainText(/выполнено \d из 6/);
  });

  test("выбор года показывает итоги и победителей", async ({ page }) => {
    await page.goto("/ru");
    const year = page.getByLabel("Год", { exact: true });
    await expect(year.locator("option")).toHaveText(["2026–2027 (идёт сейчас)", "2025–2026", "2024–2025"]);
    await year.selectOption({ label: "2024–2025" });
    // Три призёра — карточками с кубками слева направо, остальные в таблице
    const cards = page.locator("li[data-points]");
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText("Ала-Тоо");
    for (const [i, x] of (await cards.all()).entries()) await expect(x.locator(`img[src*="place-${i + 1}"]`)).toHaveCount(1);
    const rows = page.locator("tr[data-points]");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("4");
    // Команда-новичок тогда не участвовала
    await expect(page.locator("[data-points]").filter({ hasText: "Жаңы муун" })).toHaveCount(0);
    await expect(page.getByText("За неделю")).toHaveCount(0);

    await year.selectOption({ label: "2026–2027 (идёт сейчас)" });
    await expect(rows).toHaveCount(6);
    await expect(cards).toHaveCount(0);
    await expect(page.getByText("За неделю")).toHaveCount(1);
  });

  test("больше десяти команд: остальные по кнопке", async ({ page }) => {
    await page.route("**/api/rating**", async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const rows = Array.from({ length: 14 }, (_, i) => ({ ...data.rows[0], rank: i + 1, team: { ...data.rows[0].team, id: `t${i}` } }));
      await route.fulfill({ response, json: { ...data, rows } });
    });
    await page.goto("/ru");
    await page.getByLabel("Год", { exact: true }).selectOption({ label: "2025–2026" });
    const rows = page.locator("[data-points]");
    await expect(rows).toHaveCount(10);
    await page.getByRole("button", { name: "Показать все команды (14)" }).click();
    await expect(rows).toHaveCount(14);
  });

  test("если год не загрузился, прежняя таблица остаётся", async ({ page }) => {
    await page.route("**/api/rating**", (r) => r.fulfill({ status: 500, body: "{}" }));
    await page.goto("/ru");
    const year = page.getByLabel("Год", { exact: true });
    await year.selectOption({ label: "2025–2026" });
    await expect(page.getByText("Что-то пошло не так")).toBeVisible();
    await expect(year.locator("option:checked")).toHaveText("2026–2027 (идёт сейчас)");
    await expect(page.locator("tr[data-points]")).toHaveCount(6);
  });

  test("старый адрес и пункт меню ведут к рейтингу на главной", async ({ page, request }) => {
    for (const [from, to] of [["/ru/rating", /\/ru#rating$/], ["/ru/rating?season=abc", /\/ru\?season=abc#rating$/]] as const) {
      await page.goto(from);
      await expect(page).toHaveURL(to);
      await expect(page.getByRole("heading", { level: 2, name: "Рейтинг" })).toBeInViewport();
    }
    await page.goto("/ru/news");
    await page.getByRole("banner").getByRole("link", { name: "Рейтинг" }).click();
    await expect(page).toHaveURL(/\/ru\/?#rating$/);
    await expect(page.getByRole("heading", { level: 2, name: "Рейтинг" })).toBeInViewport();
    expect((await request.get("/api/rating?season=нет")).status()).toBe(400);
    expect((await request.get("/api/rating?season=abc")).status()).toBe(404);
  });
});
