import { expect, test } from "@playwright/test";
import { ADMIN, expectNoHorizontalScroll, login, user } from "./helpers";

// Телефон (Pixel 7): страницы не шире экрана, кнопки не меньше 44 px.
test.describe("телефон", () => {
  test("публичные страницы", async ({ page }) => {
    for (const url of ["/ru", "/ru/rating", "/ru/tasks", "/ru/live"]) {
      await page.goto(url);
      await expectNoHorizontalScroll(page);
    }
    await page.goto("/ru");
    const menu = page.getByRole("button", { name: "Меню" });
    const box = await menu.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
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
    for (const url of ["/ru/admin", "/ru/admin/review", "/ru/admin/teams", "/ru/admin/points", "/ru/admin/tasks/new", "/ru/admin/audit"]) {
      await page.goto(url);
      await expectNoHorizontalScroll(page);
    }
    await page.goto("/ru/admin/review");
    await page.locator('a[href*="/admin/review/c"]').first().click();
    await expect(page.getByRole("button", { name: "Сохранить решение" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
