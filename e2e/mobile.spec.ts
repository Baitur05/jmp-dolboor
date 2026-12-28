import { expect, test } from "./test";
import { ADMIN, expectNoHorizontalScroll, login, user } from "./helpers";

// Телефон (Pixel 7): страницы не шире экрана, кнопки не меньше 44 px.
test.describe("телефон", () => {
  test("публичные страницы", async ({ page }) => {
    for (const url of ["/ru", "/ru/tasks", "/ru/live"]) {
      await page.goto(url);
      await expectNoHorizontalScroll(page);
    }
    await page.goto("/ru");
    const menu = page.getByRole("button", { name: "Меню" });
    const box = await menu.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test("меню открывается, ведёт на страницу и закрывается", async ({ page }) => {
    await page.goto("/ru");
    await page.getByRole("button", { name: "Меню" }).click();
    const menu = page.locator("#mobile-menu");
    await menu.getByRole("link", { name: "Контакты" }).click();
    await expect(page).toHaveURL(/\/ru\/contacts$/);
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: "Меню" }).click();
    await page.getByRole("button", { name: "Закрыть" }).click();
    await expect(menu).toBeHidden();
  });

  test("ссылка меню на раздел той же страницы закрывает меню", async ({ page }) => {
    await page.goto("/ru");
    await page.getByRole("button", { name: "Меню" }).click();
    await page.locator("#mobile-menu").getByRole("link", { name: "Рейтинг" }).click();
    await expect(page.locator("#mobile-menu")).toBeHidden();
    await expect(page.getByRole("heading", { level: 2, name: "Рейтинг" })).toBeInViewport();
  });

  test("баллы в таблице рейтинга видны целиком", async ({ page }) => {
    await page.goto("/ru");
    const cells = await page.locator("tbody tr td:nth-child(4)").evaluateAll((els) =>
      els.map((c) => {
        const r = document.createRange();
        r.selectNodeContents(c);
        return { lines: r.getClientRects().length, right: r.getBoundingClientRect().right, frame: c.closest("table")!.parentElement!.getBoundingClientRect().right };
      }),
    );
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells) {
      expect(c.lines).toBe(1);
      expect(c.right).toBeLessThanOrEqual(c.frame);
    }
  });

  test("кабинет капитана", async ({ page }) => {
    await login(page, user("cap2"));
    for (const url of ["/ru/cabinet", "/ru/cabinet/tasks", "/ru/cabinet/reports", "/ru/cabinet/points"]) {
      await page.goto(url);
      await expectNoHorizontalScroll(page);
    }
  });

  test("админка работает на телефоне", async ({ page }) => {
    await login(page, ADMIN);
    for (const url of ["/ru/admin", "/ru/admin/review", "/ru/admin/teams", "/ru/admin/points", "/ru/admin/tasks", "/ru/admin/categories", "/ru/admin/tasks/new", "/ru/admin/audit"]) {
      await page.goto(url);
      await expectNoHorizontalScroll(page);
    }
    await page.goto("/ru/admin/review");
    await page.locator('a[href*="/admin/review/c"]').first().click();
    await expect(page.getByRole("button", { name: "Сохранить решение" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
