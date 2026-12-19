import { defineConfig, devices } from "@playwright/test";
import "dotenv/config";

/**
 * E2E-тесты на продакшн-сборке и отдельной тестовой базе (DATABASE_URL_TEST).
 * Сервер готовит scripts/e2e-server.sh: миграции, сид, сборка, запуск на :3200.
 * Тесты меняют данные, поэтому идут в один поток и по порядку.
 *
 * Браузер: по умолчанию — Chromium Playwright (`npx playwright install chromium`).
 * PW_CHANNEL=chrome — использовать установленный Google Chrome.
 */
const port = Number(process.env.E2E_PORT ?? 3200);
const channel = process.env.PW_CHANNEL || undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "ru-RU",
    timezoneId: "Asia/Bishkek",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel }, testIgnore: /mobile\.spec\.ts/ },
    // На телефоне — вёрстка и доступность (после основных сценариев: они меняют данные)
    { name: "mobile", use: { ...devices["Pixel 7"], channel }, testMatch: /(mobile|a11y)\.spec\.ts/, dependencies: ["desktop"] },
  ],
  webServer: {
    command: "bash scripts/e2e-server.sh",
    url: `http://localhost:${port}/manifest.webmanifest`,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI && process.env.E2E_REUSE === "1",
    stdout: "pipe",
    env: { E2E_PORT: String(port) },
  },
});
