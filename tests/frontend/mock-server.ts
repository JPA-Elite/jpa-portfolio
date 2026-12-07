import { spawn } from "node:child_process";
import { MongoMemoryServer } from "mongodb-memory-server";
import { PLAYWRIGHT_PORT } from "../../src/constants/ports";
import { SITE_DOMAINS } from "../../src/constants/site";

const port = Number(process.env.PLAYWRIGHT_PORT ?? PLAYWRIGHT_PORT);
const session_secret = process.env.PLAYWRIGHT_SESSION_SECRET ?? "playwright-test-secret";

export const run_command = (
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: "inherit", shell: true });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(" ")} exited with ${code ?? "unknown"}`));
    });
  });
};

export const start_mock_server = async (): Promise<void> => {
  const mongo = await MongoMemoryServer.create();
  const mongo_uri = mongo.getUri();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    MONGO_URI: mongo_uri,
    MONGO_DB: "playwright",
    SECRET_KEY: session_secret,
    FLASK_SECRET_KEY: session_secret,
    HCAPTCHA_ENABLED: process.env.PLAYWRIGHT_HCAPTCHA === "0" ? "false" : "true",
    HCAPTCHA_SITE_KEY:
      process.env.HCAPTCHA_SITE_KEY ?? "10000000-ffff-ffff-ffff-000000000001",
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "duwyfmk8t",
    MEDIA_PROXY_ENABLED: process.env.MEDIA_PROXY_ENABLED || "true",
    MEDIA_TOKEN_SECRET:
      process.env.MEDIA_TOKEN_SECRET || "playwright-test-media-secret",
    LANDING_DOMAIN: process.env.LANDING_DOMAIN || SITE_DOMAINS.landing.local,
    PROFESSIONAL_DOMAIN:
      process.env.PROFESSIONAL_DOMAIN || SITE_DOMAINS.professional.local,
    SOCIAL_DOMAIN: process.env.SOCIAL_DOMAIN || SITE_DOMAINS.social.local,
    ADMIN_DOMAIN: process.env.ADMIN_DOMAIN || SITE_DOMAINS.admin.local,
  };
  await run_command("npx", ["tsx", "scripts/migrate.ts", "all"], env);
  const next = spawn("npx", ["next", "start", "-p", String(port)], { env, stdio: "inherit", shell: true });
  let shutting_down = false;
  const shutdown = async (): Promise<void> => {
    if (shutting_down) {
      return;
    }
    shutting_down = true;
    next.kill();
    await mongo.stop();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
  next.on("error", (error) => {
    console.error(`next start failed: ${error.message}`);
    void shutdown();
  });
  next.on("exit", () => void shutdown());
};

if (process.argv[1] && process.argv[1].endsWith("mock-server.ts")) {
  start_mock_server().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`mock server failed: ${message}`);
    process.exit(1);
  });
}
