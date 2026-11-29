import { free_port } from "../../scripts/free-port";

const FRONTEND_TEST_PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4173);

export default async function global_setup(): Promise<void> {
  await free_port(FRONTEND_TEST_PORT);
}
