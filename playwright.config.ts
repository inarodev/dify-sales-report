import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
const FAKE_DIFY_PORT = 3211;

export default defineConfig({
  testDir: "src/tests/e2e",
  // 同じDBを使うので、1つずつ順番に動かす
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", locale: "ja-JP" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node --import ./src/scripts/module-hooks.ts src/tests/e2e/support/fake-dify.ts", url: `http://localhost:${FAKE_DIFY_PORT}/__health`, env: { FAKE_DIFY_PORT: String(FAKE_DIFY_PORT) } },
    {
      command: "node --import ./src/scripts/module-hooks.ts src/tests/e2e/support/start-app.ts",
      url: `http://localhost:${PORT}/login`,
      timeout: 120_000,
      // ここに書いた値は.env.localより優先される。本物のDifyやメールにつながらないよう、すべて置き換える
      env: {
        PORT: String(PORT),
        APP_DB_PATH: join(import.meta.dirname, "data/db/e2e.db"),
        DEMO_TODAY: "2026-12-21",
        DIFY_API_BASE_URL: `http://localhost:${FAKE_DIFY_PORT}`,
        DIFY_WORKFLOW_API_KEY: "e2e",
        DIFY_CHAT_API_KEY: "e2e",
        DIFY_DATASET_API_KEY: "e2e",
        DIFY_DATASET_ID: "",
        RESEND_API_KEY: "",
        MAIL_TO: "",
      },
    },
  ],
});
