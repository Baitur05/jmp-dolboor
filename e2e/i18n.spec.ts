import { type Page } from "@playwright/test";
import { expect, test } from "./test";
import { ADMIN, login, user } from "./helpers";

// Непереведённая строка next-intl выглядит как путь ключа: «admin.review.title».
const RAW_KEY = /\b(meta|nav|common|home|rating|tasks|news|team|login|cabinet|admin|enums|live|offline|pwa|footer|contacts)\.[a-zA-Z_]+(\.[a-zA-Z_]+)*\b/;

async function expectTranslated(page: Page, url: string, lang: "ky" | "ru") {
  // Вход идёт через /ru/login и запоминает русский язык в cookie — для кыргызских страниц сбрасываем
  if (lang === "ky") await page.context().clearCookies({ name: "NEXT_LOCALE" });
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  const text = await page.locator("body").innerText();
  expect(text, `${url}: ключ без перевода`).not.toMatch(RAW_KEY);
}

const PUBLIC = ["", "/tasks", "/news", "/about", "/contacts", "/login", "/live", "/offline"];
const CABINET = ["/cabinet", "/cabinet/tasks", "/cabinet/reports", "/cabinet/completed", "/cabinet/points", "/cabinet/team", "/cabinet/notifications"];
const ADMIN_PAGES = ["/admin", "/admin/review", "/admin/points", "/admin/teams", "/admin/users", "/admin/tasks", "/admin/tasks/new", "/admin/categories", "/admin/news", "/admin/seasons", "/admin/catalog", "/admin/data", "/admin/audit"];

for (const lang of ["ky", "ru"] as const) {
  const prefix = lang === "ky" ? "" : "/ru";
  test.describe(`переводы: ${lang}`, () => {
    test.use({ locale: lang === "ky" ? "ky-KG" : "ru-RU" });

    test("публичные страницы", async ({ page }) => {
      for (const u of PUBLIC) await expectTranslated(page, prefix + u || "/", lang);
    });

    test("кабинет", async ({ page }) => {
      await login(page, user("cap4"));
      for (const u of CABINET) await expectTranslated(page, prefix + u, lang);
    });

    test("админка", async ({ page }) => {
      await login(page, ADMIN);
      for (const u of ADMIN_PAGES) await expectTranslated(page, prefix + u, lang);
    });
  });
}

test("кыргызские буквы в заголовках — из шрифта сайта, без подмены", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  for (const url of ["/ky/about", "/ky/news", "/ky/tasks", "/ky"]) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "main .display, main h1, main h2" });
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      for (const f of fonts) expect(f.familyName, url).toMatch(/^Golos/);
    }
  }
});
