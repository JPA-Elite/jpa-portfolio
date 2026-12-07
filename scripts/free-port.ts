import { execFileSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEV_PORT, PLAYWRIGHT_PORT } from "../src/constants/ports";

export const default_port = DEV_PORT;

const NAMED_PORTS: Record<string, number> = {
  dev: DEV_PORT,
  playwright: PLAYWRIGHT_PORT,
};

export function resolve_cli_port(value: string | undefined): number {
  if (value && value in NAMED_PORTS) {
    return NAMED_PORTS[value];
  }
  const parsed = Number(value ?? process.env.PORT ?? default_port);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : default_port;
}

const delay = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

const run_command = (command: string, args: string[]): string | null => {
  try {
    return execFileSync(command, args, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch (error) {
    const stdout = (error as { stdout?: string | Buffer }).stdout;
    if (typeof stdout === "string") {
      return stdout;
    }
    if (Buffer.isBuffer(stdout)) {
      return stdout.toString("utf-8");
    }
    return null;
  }
};

export const parse_netstat_listeners = (output: string, port: number): number[] => {
  const pids = new Set<number>();
  for (const line of output.split(/\r?\n/)) {
    if (!/\bLISTENING\b/i.test(line)) {
      continue;
    }
    const columns = line.trim().split(/\s+/);
    const local_address = columns[1] ?? "";
    const pid_text = columns[columns.length - 1] ?? "";
    const local_port = Number(local_address.slice(local_address.lastIndexOf(":") + 1));
    const pid = Number(pid_text);
    if (local_port !== port) {
      continue;
    }
    if (Number.isInteger(pid) && pid > 0) {
      pids.add(pid);
    }
  }
  return [...pids];
};

export const parse_pid_list = (output: string): number[] => {
  const pids = new Set<number>();
  for (const token of output.split(/\s+/)) {
    const pid = Number(token);
    if (Number.isInteger(pid) && pid > 0) {
      pids.add(pid);
    }
  }
  return [...pids];
};

export const find_listening_pids = (
  port: number,
  platform: NodeJS.Platform = process.platform
): number[] => {
  if (platform === "win32") {
    const output = run_command("netstat", ["-ano"]);
    return output ? parse_netstat_listeners(output, port) : [];
  }
  const output = run_command("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"]);
  return output ? parse_pid_list(output) : [];
};

export const terminate_pid = (
  pid: number,
  platform: NodeJS.Platform = process.platform
): boolean => {
  if (pid === process.pid) {
    return false;
  }
  try {
    if (platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/F"], { stdio: "ignore" });
    } else {
      process.kill(pid, "SIGKILL");
    }
    return true;
  } catch {
    return false;
  }
};

export const is_port_in_use = (
  port: number,
  host = "127.0.0.1",
  timeout_ms = 500
): Promise<boolean> => {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const finish = (in_use: boolean): void => {
      socket.destroy();
      resolve(in_use);
    };
    socket.setTimeout(timeout_ms, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
};

export const wait_for_port_free = async (
  port: number,
  timeout_ms = 10000,
  probe: (port: number) => Promise<boolean> = is_port_in_use
): Promise<boolean> => {
  const deadline = Date.now() + timeout_ms;
  while (Date.now() < deadline) {
    if (!(await probe(port))) {
      return true;
    }
    await delay(150);
  }
  return !(await probe(port));
};

export type FreePortResult = { killed: number[]; freed: boolean };

export type FreePortDeps = {
  find_listening_pids: (port: number) => number[];
  terminate_pid: (pid: number) => boolean;
  wait_for_port_free: (port: number) => Promise<boolean>;
};

export const free_port = async (
  port: number,
  deps: Partial<FreePortDeps> = {}
): Promise<FreePortResult> => {
  const find = deps.find_listening_pids ?? find_listening_pids;
  const terminate = deps.terminate_pid ?? terminate_pid;
  const wait = deps.wait_for_port_free ?? wait_for_port_free;
  const pids = find(port);
  const killed = pids.filter((pid) => terminate(pid));
  const freed = await wait(port);
  return { killed, freed };
};

const is_main_module = (): boolean => {
  if (!process.argv[1]) {
    return false;
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
};

if (is_main_module()) {
  const port = resolve_cli_port(process.argv[2]);
  free_port(port)
    .then((result) => {
      if (result.killed.length) {
        console.log(`Stopped process ${result.killed.join(", ")} on port ${port}.`);
      }
      if (!result.freed) {
        console.warn(`Port ${port} is still in use; Next.js may pick another port.`);
      }
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`Could not free port ${port}: ${message}`);
    });
}
