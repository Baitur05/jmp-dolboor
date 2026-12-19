import { expect, test } from "@playwright/test";
import { ADMIN, login, user } from "./helpers";

/**
 * Апелляция: жюри отклоняет отчёт → капитан подаёт апелляцию (один раз) →
 * тот же член жюри решать её не может → администратор удовлетворяет → отчёт снова на проверке.
 */
test.describe.serial("апелляция", () => {
  const TASK = "Зимняя помощь пожилым"; // отчёт команды «Жаңы муун» (cap6) из сида
  let reviewUrl = "";

  test("жюри отклоняет отчёт с комментарием", async ({ page }) => {
    await login(page, user("jury1"));
    await page.goto("/ru/admin/review");
    await page.getByRole("link", { name: new RegExp(TASK) }).first().click();
    await page.waitForURL(/\/admin\/review\/[^/?]+$/);
    reviewUrl = new URL(page.url()).pathname;
    await page.getByText("Отклонить", { exact: true }).click();
    await page.getByLabel(/Комментарий для команды/).fill("На фото не видно, кому помогали.");
    await page.getByRole("button", { name: "Сохранить решение" }).click();
    await expect(page.getByText("Отклонён").first()).toBeVisible();
  });

  test("капитан подаёт апелляцию — только один раз", async ({ page }) => {
    await login(page, user("cap6"));
    await page.goto("/ru/cabinet/reports");
    await page.getByRole("link", { name: new RegExp(TASK) }).first().click();
    await expect(page.getByText("На фото не видно, кому помогали.")).toBeVisible();
    await page.getByLabel("Подать апелляцию").fill("Прикладываем фото с дровами во дворе каждого из четырёх домов.");
    await page.getByRole("button", { name: "Отправить апелляцию" }).click();
    await expect(page.getByText("На рассмотрении")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Отправить апелляцию" })).toHaveCount(0);
  });

  test("тот же член жюри не решает апелляцию", async ({ page }) => {
    await login(page, user("jury1"));
    await page.goto(reviewUrl);
    await expect(page.getByText("Прикладываем фото с дровами")).toBeVisible();
    await expect(page.getByRole("button", { name: /Удовлетворить/ })).toHaveCount(0);
  });

  test("администратор удовлетворяет апелляцию — отчёт снова на проверке", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/ru/admin/review?filter=appeals");
    await page.getByRole("link", { name: new RegExp(TASK) }).first().click();
    const grant = page.locator("form").filter({ has: page.getByRole("button", { name: /Удовлетворить/ }) });
    await grant.getByLabel("Комментарий для команды").fill("Фото подтверждают работу — проверим ещё раз.");
    await grant.getByRole("button", { name: /Удовлетворить/ }).click();
    await expect(page.getByRole("button", { name: "Сохранить решение" })).toBeVisible();
    await expect(page.getByText(/Апелляция: Удовлетворена/)).toBeVisible();
  });
});
