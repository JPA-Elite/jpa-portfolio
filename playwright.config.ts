import { defineConfig, devices } from "@playwright/test";
import { PLAYWRIGHT_PORT } from "./src/constants/ports";
import { SITE_LOCAL_HOST_GLOB } from "./src/constants/site";

const port = Number(process.env.PLAYWRIGHT_PORT ?? PLAYWRIGHT_PORT);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

const web_server_env: Record<string, string> = {};
for (const [key, value] of Object.entries(process.env)) {
  if (value !== undefined) {
    web_server_env[key] = value;
  }
}
web_server_env.PLAYWRIGHT_PORT = String(port);
web_server_env.PLAYWRIGHT_SESSION_SECRET = "playwright-test-secret";
web_server_env.SECRET_KEY = "playwright-test-secret";
web_server_env.FLASK_SECRET_KEY = "playwright-test-secret";

if (process.env.PLAYWRIGHT_HCAPTCHA !== "0") {
  web_server_env.HCAPTCHA_ENABLED = "true";
}

export default defineConfig({
  testDir: "./tests/frontend",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  expect: {
    timeout: 7000,
  },
  reporter: [["list"]],
  globalSetup: "./tests/frontend/global-setup.ts",
  globalTeardown: "./tests/frontend/global-teardown.ts",
  use: {
    baseURL,
    headless: true,
    launchOptions: {
      args: [`--host-resolver-rules=MAP ${SITE_LOCAL_HOST_GLOB} 127.0.0.1`],
    },
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: {
    command: `npm run build && npx tsx tests/frontend/mock-server.ts`,
    url: baseURL,
    timeout: 180000,
    reuseExistingServer: !process.env.CI,
    env: web_server_env,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
