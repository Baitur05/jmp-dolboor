import path from "node:path";
import { expect, test } from "@playwright/test";
import { ADMIN, login, logout, ratingPoints, user } from "./helpers";

/**
 * Главный сценарий конкурса: капитан отправляет отчёт → жюри своей школы его не видит →
 * администратор принимает → баллы и бонус в рейтинге → команда получает уведомление.
 * Шаги зависят друг от друга, поэтому идут последовательно.
 */
test.describe.serial("отчёт от отправки до рейтинга", () => {
  const TASK = "Собрать 20 книг для школьной библиотеки";
  let reportPath = "";
  let before = 0;

  test("капитан отправляет отчёт с фото", async ({ page }) => {
    before = await ratingPoints(page, "Тулпар");
    await login(page, user("cap1"));
    await page.goto("/ru/cabinet/tasks?kind=OPEN");
    await page.getByRole("link", { name: new RegExp(TASK) }).first().click();
    await page.getByLabel("Что вы сделали?").fill("Собрали 24 книги на кыргызском языке и передали в библиотеку школы.");
    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, "fixtures/photo1.jpg"));
    const send = page.getByRole("button", { name: "Отправить отчёт" });
    await expect(send).toBeEnabled({ timeout: 30_000 });
    await send.click();
    await expect(page).toHaveURL(/\/cabinet\/reports\/[^/?]+\?sent=1/);
    await expect(page.getByText("На проверке").first()).toBeVisible();
    reportPath = new URL(page.url()).pathname.replace("/ru/cabinet/reports/", "");
    expect(reportPath).not.toBe("");
  });

  test("жюри из той же школы не видит отчёт (конфликт интересов)", async ({ page }) => {
    await login(page, user("jury1"));
    await page.goto("/ru/admin/review");
    await expect(page.locator(`a[href$="/admin/review/${reportPath}"]`)).toHaveCount(0);
    await page.goto(`/ru/admin/review/${reportPath}`);
    await expect(page.getByRole("button", { name: "Сохранить решение" })).toHaveCount(0);
  });

  test("администратор принимает отчёт, баллы и бонус попадают в рейтинг", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto(`/ru/admin/review/${reportPath}`);
    // Фото отчёта загружено и показывается проверяющему
    const photo = page.locator('img[src*="uploads"], img[src*="_next/image"]').first();
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.getByText("Принять", { exact: true }).click();
    const pointsInput = page.getByRole("spinbutton");
    const max = Number(await pointsInput.inputValue());
    expect(max).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Сохранить решение" }).click();
    await expect(page.getByText("Принят").first()).toBeVisible();

    await logout(page);
    const bonus = Math.max(1, Math.round(max * 0.1)); // третье принятие задания — ещё со слотом бонуса
    await expect.poll(() => ratingPoints(page, "Тулпар")).toBe(before + max + bonus);
  });

  test("команда видит уведомление о решении", async ({ page }) => {
    await login(page, user("cap1"));
    await page.goto("/ru/cabinet/notifications");
    await expect(page.getByText(new RegExp(`${TASK}.*Принят`)).first()).toBeVisible();
  });

  test("ручное изменение баллов с причиной и его отмена", async ({ page }) => {
    const team = "Ала-Тоо";
    const start = await ratingPoints(page, team);
    await login(page, ADMIN);
    await page.goto("/ru/admin/points");
    await page.getByLabel("Команда").first().selectOption({ label: team });
    await page.getByLabel("Сколько баллов").fill("7");
    await page.getByLabel("Причина").first().fill("Призовое место на областном форуме");
    await page.getByRole("button", { name: "Применить" }).click();
    await expect(page.getByText("Призовое место на областном форуме").first()).toBeVisible();
    await expect.poll(() => ratingPoints(page, team)).toBe(start + 7);

    await page.goto("/ru/admin/points");
    const entry = page.locator("li").filter({ hasText: "Призовое место на областном форуме" }).first();
    await entry.getByText("Отменить запись").first().click();
    await entry.getByLabel("Причина").fill("Ошибочно начислено");
    page.once("dialog", (d) => d.accept());
    await entry.getByRole("button", { name: "Отменить запись" }).click();
    await expect.poll(() => ratingPoints(page, team)).toBe(start);
  });

  test("изменения попали в журнал действий", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/ru/admin/audit");
    await expect(page.getByText("Отчёт проверен").first()).toBeVisible();
    await expect(page.getByText("Ручное изменение баллов").first()).toBeVisible();
  });
});
