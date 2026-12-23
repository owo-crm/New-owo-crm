import { defineConfig, devices } from "@playwright/test";

/**
 * Сквозные тесты (браузер). Запуск: npm run test:e2e
 * Нужна ОТДЕЛЬНАЯ тестовая база в DATABASE_URL: global-setup её полностью очищает.
 * PW_CHROMIUM_PATH — путь к уже установленному Chromium (если `npx playwright install` недоступен).
 */
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  workers: 1,
  outputDir: "test-results",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3200",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "npm run build && npx next start -p 3200",
    url: "http://localhost:3200/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      INTAKE_IP_SALT: "e2e-salt",
      NOTIFICATION_WORKER: "off",
      // Вход в CRM Адама в тестах: канал сайта из global-setup и тестовый пароль (не настоящий).
      CRM_INTAKE_KEY: "00000000-0000-4000-8000-000000000e2e",
      CRM_ADMIN_PASSWORD: "e2e-haslo-123",
      // OWO Hub: тестовые адреса и заглушка Resend из global-setup (письма никуда не уходят).
      HUB_EMAILS: "desktop.e2e@owoads.com,mobile.e2e@owoads.com",
      RESEND_API_KEY: "e2e-stub",
      RESEND_API_URL: "http://127.0.0.1:3998",
      NOTIFICATION_EMAIL_FROM: "OWO Hub <hub@owocrm.test>",
    },
  },
});
