import { describe, expect, it } from "vitest";
import {
  free_port,
  parse_netstat_listeners,
  parse_pid_list,
  resolve_cli_port,
  wait_for_port_free,
} from "../../scripts/free-port";

const netstat_output = [
  "",
  "Active Connections",
  "",
  "  Proto  Local Address          Foreign Address        State           PID",
  "  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       26264",
  "  TCP    127.0.0.1:3000         127.0.0.1:51234        ESTABLISHED     26264",
  "  TCP    [::]:3000              [::]:0                 LISTENING       26264",
  "  TCP    0.0.0.0:3001           0.0.0.0:0              LISTENING       999",
].join("\r\n");

describe("parse_netstat_listeners", () => {
  it("returns the pid listening on the requested port", () => {
    expect(parse_netstat_listeners(netstat_output, 3000)).toEqual([26264]);
  });

  it("ignores other ports and non listening rows", () => {
    expect(parse_netstat_listeners(netstat_output, 3001)).toEqual([999]);
    expect(parse_netstat_listeners(netstat_output, 3002)).toEqual([]);
  });

  it("returns nothing for empty output", () => {
    expect(parse_netstat_listeners("", 3000)).toEqual([]);
  });
});

describe("resolve_cli_port", () => {
  it("maps named ports", () => {
    expect(resolve_cli_port("dev")).toBe(3000);
    expect(resolve_cli_port("playwright")).toBe(4173);
  });

  it("parses numeric values and falls back to the dev port", () => {
    expect(resolve_cli_port("8080")).toBe(8080);
    expect(resolve_cli_port("invalid")).toBe(3000);
  });
});

describe("parse_pid_list", () => {
  it("parses whitespace separated pids", () => {
    expect(parse_pid_list("1234\n5678\n")).toEqual([1234, 5678]);
  });

  it("skips invalid values and duplicates", () => {
    expect(parse_pid_list("abc 12 0 12 -4")).toEqual([12]);
  });
});

describe("wait_for_port_free", () => {
  it("resolves once the probe reports the port is free", async () => {
    const probes = [true, true, false];
    const freed = await wait_for_port_free(3000, 5000, async () => probes.shift() ?? false);
    expect(freed).toBe(true);
  });

  it("gives up when the port stays busy", async () => {
    const freed = await wait_for_port_free(3000, 300, async () => true);
    expect(freed).toBe(false);
  });
});

describe("free_port", () => {
  it("terminates every listening pid and waits for the port", async () => {
    const terminated: number[] = [];
    let waits = 0;
    const result = await free_port(3000, {
      find_listening_pids: () => [111, 222],
      terminate_pid: (pid) => {
        terminated.push(pid);
        return pid === 111;
      },
      wait_for_port_free: async () => {
        waits += 1;
        return true;
      },
    });
    expect(terminated).toEqual([111, 222]);
    expect(result).toEqual({ killed: [111], freed: true });
    expect(waits).toBe(1);
  });

  it("reports a port that could not be freed", async () => {
    const result = await free_port(3000, {
      find_listening_pids: () => [],
      terminate_pid: () => false,
      wait_for_port_free: async () => false,
    });
    expect(result).toEqual({ killed: [], freed: false });
  });
});
