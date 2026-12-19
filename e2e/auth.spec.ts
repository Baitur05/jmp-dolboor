import { expect, test } from "@playwright/test";
import { login, user } from "./helpers";

test.describe("вход и доступ", () => {
  test("гость из кабинета попадает на вход", async ({ page }) => {
    await page.goto("/ru/cabinet");
    await expect(page).toHaveURL(/\/ru\/login/);
  });

  test("гость не попадает в админку", async ({ page }) => {
    await page.goto("/ru/admin");
    await expect(page).toHaveURL(/\/ru\/login/);
  });

  test("неверный пароль — понятная ошибка", async ({ page }) => {
    await page.goto("/ru/login");
    await page.getByLabel("Логин").fill("cap3");
    await page.getByLabel("Пароль").fill("wrong-password");
    await page.getByRole("button", { name: "Войти" }).click();
    await expect(page.getByText("Неверный логин или пароль.")).toBeVisible();
  });

  test("5 неудачных попыток — вход заблокирован на 15 минут", async ({ page }) => {
    await page.goto("/ru/login");
    const attempt = async (password: string) => {
      await page.getByLabel("Логин").fill("mem6a");
      await page.getByLabel("Пароль").fill(password);
      // Ждём ответ сервера, иначе следующая попытка уйдёт раньше, чем закончится предыдущая
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/login")),
        page.getByRole("button", { name: "Войти" }).click(),
      ]);
    };
    for (let i = 0; i < 5; i++) {
      await attempt(`wrong-${i}`);
      await expect(page.getByText("Неверный логин или пароль.")).toBeVisible();
    }
    // Даже верный пароль не принимается, пока действует блокировка
    await attempt(user("mem6a").password);
    await expect(page.getByText("Слишком много неудачных попыток")).toBeVisible();
  });

  test("капитан не видит админку", async ({ page }) => {
    await login(page, user("cap2"));
    await expect(page).toHaveURL(/\/ru\/cabinet/);
    await page.goto("/ru/admin");
    await expect(page).not.toHaveURL(/\/admin/);
  });
});
