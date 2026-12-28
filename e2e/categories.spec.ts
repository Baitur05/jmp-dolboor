import { expect, test } from "./test";
import { ADMIN, login, logout, user } from "./helpers";

// Путь задания: админ создаёт категорию и задание → оно видно на сайте → завершено → в архиве.
test.describe.serial("категория и задание от создания до архива", () => {
  const CATEGORY = "Робототехника";
  const TASK = "Собрать робота из вторсырья";
  let taskPath = "";

  const row = (page: import("@playwright/test").Page) => page.locator("li").filter({ hasText: TASK });

  test("администратор создаёт категорию, введённое не пропадает при ошибке", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/ru/admin/tasks");
    await page.getByRole("link", { name: "+ Новая категория" }).click();
    await expect(page).toHaveURL(/\/ru\/admin\/categories$/);
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Создать" }) });
    await form.getByLabel("Название (кырг.)").fill("Робототехника (кырг.)");
    await form.getByLabel("Название (рус.)").fill(CATEGORY);
    await form.getByLabel("Лампочка").check();
    await form.getByLabel("Цвет").fill("#ffee88");
    await form.getByRole("button", { name: "Создать" }).click();
    await expect(form.getByText(/Цвет слишком светлый/)).toBeVisible();
    await expect(form.getByLabel("Название (рус.)")).toHaveValue(CATEGORY);
    await expect(form.getByLabel("Лампочка")).toBeChecked();
    await form.getByLabel("Цвет").fill("#0f5f73");
    await form.getByRole("button", { name: "Создать" }).click();
    await expect(form.getByText("Сохранено")).toBeVisible();
    await expect(page.locator("summary").filter({ hasText: CATEGORY })).toBeVisible();

    await page.goto("/ru");
    await expect(page.locator('section[aria-labelledby="categories"]').getByText(CATEGORY)).toBeVisible();
  });

  test("задание создаётся сразу в этой категории и появляется на сайте", async ({ page }) => {
    await login(page, ADMIN);
    await page.goto("/ru/admin/tasks");
    await page.getByRole("link", { name: `Новое задание в категории «${CATEGORY}»` }).click();
    await expect(page.getByLabel("Категория").locator("option:checked")).toHaveText(CATEGORY);
    await page.getByLabel("Название (кырг.)").fill("Робот жасоо");
    await page.getByLabel("Название (рус.)").fill(TASK);
    await page.getByLabel("Описание (кырг.)").fill("Керексиз буюмдардан робот жасагыла.");
    await page.getByLabel("Описание (рус.)").fill("Соберите робота из ненужных вещей.");
    await page.getByLabel("Тип").selectOption("OPEN");
    await page.getByLabel("Статус").selectOption("PUBLISHED");
    await page.getByRole("button", { name: "Создать" }).click();
    await expect(page).toHaveURL(/\/ru\/admin\/tasks$/);
    await logout(page); // администратору вместо отправки показывают «Изменить задание»

    await page.goto("/ru/tasks");
    await expect(page.getByRole("heading", { level: 2, name: new RegExp(CATEGORY) })).toBeVisible();
    await page.getByRole("link", { name: new RegExp(TASK) }).click();
    await expect(page.getByRole("heading", { level: 1, name: TASK })).toBeVisible();
    taskPath = new URL(page.url()).pathname;
    await expect(page.getByRole("link", { name: /Отправить отчёт/ })).toBeVisible();
  });

  for (const step of [
    { button: "Завершить", tab: /Завершены/, state: "finished", label: "Завершено", note: /Задание завершено\. Отчёты/, cabinet: "Задание завершено" },
    { button: "В архив", tab: /Архив/, state: "archived", label: "В архиве", note: /Задание в архиве\. Отчёты/, cabinet: "Задание в архиве" },
  ]) {
    test(`«${step.button}» переносит задание на сайте и в кабинете`, async ({ page }) => {
      await login(page, ADMIN);
      await page.goto("/ru/admin/tasks");
      await row(page).getByRole("button", { name: step.button }).click();
      await expect(row(page).getByText(new RegExp(`^${step.label}`))).toBeVisible();
      await logout(page);

      await page.goto("/ru/tasks");
      await expect(page.getByText(TASK)).toHaveCount(0);
      await page.getByRole("tab", { name: step.tab }).click();
      await expect(page).toHaveURL(new RegExp(`state=${step.state}`));
      await expect(row(page)).toContainText(step.label);

      const res = await page.goto(taskPath);
      expect(res!.status()).toBe(200);
      await expect(page.getByText(step.note)).toBeVisible();
      await expect(page.getByRole("link", { name: /Отправить отчёт/ })).toHaveCount(0);

      await login(page, user("cap3"));
      await page.goto(`/ru/cabinet/tasks?state=${step.state}`);
      await expect(row(page)).toContainText(step.cabinet);
      await row(page).getByRole("link").click();
      await expect(page.getByText(step.cabinet, { exact: true }).last()).toBeVisible();
      await expect(page.locator('input[type="file"]')).toHaveCount(0);
    });
  }
});
