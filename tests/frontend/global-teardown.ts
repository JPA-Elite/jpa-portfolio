import { rm } from "node:fs/promises";
import { join } from "node:path";

export default async function global_teardown(): Promise<void> {
  await rm(join(process.cwd(), "test-results"), { force: true, recursive: true });
}
