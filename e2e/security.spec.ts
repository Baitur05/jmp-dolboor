import { type Page } from "@playwright/test";
import { expect, test } from "./test";
import { ADMIN, login, user } from "./helpers";

/** Отправляет форму входа и ждёт ответ сервера. */
async function attempt(page: Page, name: string, password: string) {
  await page.getByLabel("Логин").fill(name);
  await page.getByLabel("Пароль").fill(password);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/login")),
    page.getByRole("button", { name: "Войти" }).click(),
  ]);
}

async function changePassword(page: Page, current: string, next: string, confirm = next) {
  await page.getByLabel("Текущий пароль").fill(current);
  await page.getByLabel("Новый пароль", { exact: true }).fill(next);
  await page.getByLabel("Новый пароль ещё раз").fill(confirm);
  await page.getByRole("button", { name: "Сменить пароль" }).click();
}

test.describe("пароли и сессии", () => {
  test("смена своего пароля: текущая сессия остаётся, другие завершаются", async ({ page, browser }) => {
    const me = user("mem5b");
    const fresh = `Novyi-${Date.now()}`;
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await login(otherPage, me);

    await login(page, me);
    await page.getByRole("link", { name: "Мой пароль" }).click();
    await changePassword(page, "wrong-password", fresh);
    await expect(page.getByText("Текущий пароль неверный.")).toBeVisible();
    await changePassword(page, me.password, fresh, `${fresh}x`);
    await expect(page.getByText("Новый пароль и его повтор не совпадают.")).toBeVisible();
    await changePassword(page, me.password, fresh);
    await expect(page.getByText("Пароль изменён.")).toBeVisible();
    await page.goto("/ru/cabinet");
    await expect(page).toHaveURL(/\/ru\/cabinet$/);

    await otherPage.goto("/ru/cabinet");
    await expect(otherPage).toHaveURL(/\/ru\/login/);
    await attempt(otherPage, me.login, me.password);
    await expect(otherPage.getByText("Неверный логин или пароль.")).toBeVisible();
    await login(otherPage, { ...me, password: fresh });
    await other.close();
  });

  test("сброс пароля капитаном сразу завершает сессию участника", async ({ page, browser }) => {
    const other = await browser.newContext();
    const member = await other.newPage();
    await login(member, user("mem4b"));

    await login(page, user("cap4"));
    await page.goto("/ru/cabinet/team");
    await page.getByRole("button", { name: "Новый пароль" }).last().click();
    const shown = page.getByText(/mem4[a-z] \/ /).first();
    await expect(shown).toBeVisible();
    // Сбрасываем всем участникам: порядок в списке не важен
    for (const b of await page.getByRole("button", { name: "Новый пароль" }).all()) {
      await b.click();
      await expect(b).toBeEnabled();
    }
    await expect(async () => {
      await member.goto("/ru/cabinet");
      expect(member.url()).toContain("/ru/login");
    }).toPass();
    await other.close();
  });
});

test.describe("лимит входа", () => {
  test("подставленный IP не обходит лимит", async ({ page }) => {
    await page.goto("/ru/login");
    for (let i = 0; i < 6; i++) {
      await page.setExtraHTTPHeaders({ "x-real-ip": `198.51.100.${i}`, "x-forwarded-for": `198.51.100.${i}` });
      await attempt(page, "mem5a", `wrong-${i}`);
    }
    await expect(page.getByText("Слишком много неудачных попыток")).toBeVisible();
  });

  test("чужие ошибки не блокируют владельца на его устройстве", async ({ page, browser }) => {
    const me = user("mem3a");
    await login(page, me);
    await page.getByRole("button", { name: "Выйти" }).click();
    await expect(page).toHaveURL(/\/ru$/);

    const stranger = await browser.newContext();
    const strangerPage = await stranger.newPage();
    await strangerPage.goto("/ru/login");
    for (let i = 0; i < 6; i++) await attempt(strangerPage, me.login, `wrong-${i}`);
    await expect(strangerPage.getByText("Слишком много неудачных попыток")).toBeVisible();
    await stranger.close();

    await login(page, me);
    await expect(page).toHaveURL(/\/ru\/cabinet/);
  });
});

test("сообщение с формы «Контакты» видно администратору", async ({ page }) => {
  const text = `Когда начнётся финал? ${Date.now()}`;
  await page.goto("/ru/contacts");
  await page.getByLabel("Ваше имя").fill("Айпери");
  await page.getByLabel("Телефон или e-mail").fill("aiperi@example.com");
  await page.getByLabel("Сообщение").fill(text);
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByText("Сообщение отправлено")).toBeVisible();

  await login(page, ADMIN);
  await page.getByRole("link", { name: /^Сообщения/ }).click();
  const item = page.locator("li").filter({ hasText: text });
  await expect(item.getByRole("link", { name: "aiperi@example.com" })).toBeVisible();
  await item.getByRole("button", { name: "Отметить обработанным" }).click();
  await expect(item).toHaveCount(0);

  await page.getByRole("link", { name: /^Обработанные/ }).click();
  await expect(item).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await item.getByRole("button", { name: "Удалить" }).click();
  await expect(item).toHaveCount(0);
});

test("жюри не видит сообщения с сайта", async ({ page }) => {
  await login(page, user("jury2"));
  await expect(page.getByRole("link", { name: /^Сообщения/ })).toHaveCount(0);
  await page.goto("/ru/admin/messages");
  await expect(page).toHaveURL(/\/admin\?denied=1/);
});
