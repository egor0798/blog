import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${PORT}`;

/**
 * E2E-тесты гоняются против продакшен-сборки (standalone, как в Docker).
 * Сборку нужно сделать заранее: `npm run build`.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Данные идут из публичного JSONPlaceholder — одна повторная попытка в CI
  // сглаживает сетевые сбои.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    // Локально можно использовать установленный браузер вместо скачанного:
    // E2E_BROWSER_CHANNEL=chrome (или msedge) npm run test:e2e
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node scripts/serve-standalone.mjs",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT), HOSTNAME: "127.0.0.1" },
    timeout: 60_000,
  },
});
