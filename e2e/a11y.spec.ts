import { type Page } from "@playwright/test";
import { expect, test } from "./test";
import { collectA11yIssues } from "./a11y";
import { ADMIN, login, user } from "./helpers";

// ТЗ: текст от 16 px, контраст от 4.5:1, кнопки от 44 px — на телефоне и на компьютере.
test.use({ reducedMotion: "reduce" });

async function check(page: Page, urls: string[]) {
  for (const url of urls) {
    await page.goto(url);
    // Chrome не сообщает о конце отменённых предзагрузок ссылок, поэтому ждём тишины недолго
    await page.waitForLoadState("networkidle", { timeout: 3_000 }).catch(() => {});
    const issues = await page.evaluate(collectA11yIssues);
    expect(issues, url).toEqual([]);
  }
}

test("доступность: публичные страницы", async ({ page }) => {
  await check(page, ["/ru", "/ru/tasks", "/ru/tasks?state=finished", "/ru/tasks?state=archived", "/ru/news", "/ru/about", "/ru/contacts", "/ru/login", "/ru/live", "/ru/offline"]);
});

test("доступность: кабинет", async ({ page }) => {
  await login(page, user("cap3"));
  await check(page, ["/ru/cabinet", "/ru/cabinet/tasks", "/ru/cabinet/reports", "/ru/cabinet/points", "/ru/cabinet/team", "/ru/cabinet/notifications", "/ru/cabinet/account"]);
});

test("доступность: админка", async ({ page }) => {
  await login(page, ADMIN);
  await check(page, ["/ru/admin", "/ru/admin/review", "/ru/admin/points", "/ru/admin/teams", "/ru/admin/users", "/ru/admin/tasks", "/ru/admin/tasks/new", "/ru/admin/categories", "/ru/admin/seasons", "/ru/admin/catalog", "/ru/admin/data", "/ru/admin/audit", "/ru/admin/messages", "/ru/admin/account"]);
});
