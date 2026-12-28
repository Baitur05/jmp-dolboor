import { expect, type Page } from "@playwright/test";

/** Тестовые пароли — только из .env/окружения, как и в сиде. */
export const ADMIN = { login: (process.env.SEED_ADMIN_LOGIN ?? "admin").toLowerCase(), password: process.env.SEED_ADMIN_PASSWORD ?? "" };
export const user = (login: string) => ({ login, password: process.env.SEED_DEFAULT_PASSWORD ?? "" });

export async function login(page: Page, who: { login: string; password: string }, next?: string) {
  if (!who.password) throw new Error("Задайте SEED_ADMIN_PASSWORD и SEED_DEFAULT_PASSWORD в .env");
  await page.goto(`/ru/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Логин").fill(who.login);
  await page.getByLabel("Пароль").fill(who.password);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  // Уходим со страницы: ответ на незаконченный запрос мог бы вернуть cookie сессии после очистки
  await page.goto("about:blank");
  await page.context().clearCookies();
}

/** Страница не шире экрана — проверка вёрстки на телефоне. */
export async function expectNoHorizontalScroll(page: Page) {
  const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(scroll).toBeLessThanOrEqual(client + 1);
}

/** Баллы команды на публичной странице рейтинга. */
export async function ratingPoints(page: Page, team: string) {
  await page.goto("/ru");
  const row = page.locator("[data-points]").filter({ has: page.getByText(team, { exact: true }) });
  return Number(await row.getAttribute("data-points"));
}
