import { expect, test as base } from "@playwright/test";

/**
 * Общий `test` для всех сценариев: если Content-Security-Policy что-то
 * заблокировала (скрипт, стиль, картинку, запрос), тест падает.
 */
export const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      page.on("console", (msg) => {
        const text = msg.text();
        if (/Content Security Policy|Refused to (load|execute|connect|apply|frame)/i.test(text)) violations.push(`${page.url()}: ${text}`);
      });
      await use();
      expect(violations, "нарушения CSP").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
