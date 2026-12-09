import { beforeEach, describe, expect, it, vi } from "vitest";

const cookie_store = vi.hoisted(() => ({
  values: new Map<string, string>(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (!cookie_store.values.has(name)) {
        return undefined;
      }
      return { name, value: cookie_store.values.get(name) };
    },
    set: (name: string, value: string) => {
      cookie_store.values.set(name, value);
    },
  }),
}));

import { NextResponse } from "next/server";
import { FLASH_COOKIE, append_flash, read_flashes, set_flash } from "@/security/flash";

function encoded_messages(messages: Array<{ message: string; category: string }>): string {
  return encodeURIComponent(JSON.stringify(messages));
}

function decoded_cookie(value: string | undefined): unknown {
  return value ? JSON.parse(decodeURIComponent(value)) : null;
}

describe("read_flashes", () => {
  beforeEach(() => {
    cookie_store.values.clear();
  });

  it("returns an empty list without a cookie", async () => {
    expect(await read_flashes()).toEqual([]);
  });

  it("parses stored messages and drops malformed entries", async () => {
    cookie_store.values.set(
      FLASH_COOKIE,
      encoded_messages([
        { message: "saved", category: "success" },
        { message: "", category: "info" },
      ]),
    );

    expect(await read_flashes()).toMatchObject([{ message: "saved", category: "success" }]);

    cookie_store.values.set(FLASH_COOKIE, "not-json");
    expect(await read_flashes()).toEqual([]);
  });
});

describe("set_flash", () => {
  beforeEach(() => {
    cookie_store.values.clear();
  });

  it("appends to existing messages and caps the queue", async () => {
    cookie_store.values.set(
      FLASH_COOKIE,
      encoded_messages([{ message: "existing", category: "info" }]),
    );

    await set_flash("added", "warning");

    const messages = decoded_cookie(cookie_store.values.get(FLASH_COOKIE)) as Array<{
      id: string;
      message: string;
      category: string;
    }>;

    expect(messages).toMatchObject([
      { message: "existing", category: "info" },
      { message: "added", category: "warning" },
    ]);
    expect(messages[1].id).toBeTruthy();
  });

  it("gives every flash a unique id that survives a read", async () => {
    await set_flash("first", "info");
    await set_flash("second", "info");

    const stored = decoded_cookie(cookie_store.values.get(FLASH_COOKIE)) as Array<{ id: string }>;
    expect(stored[0].id).not.toBe(stored[1].id);

    const read = await read_flashes();
    expect(read.map((entry) => entry.id)).toEqual(stored.map((entry) => entry.id));
  });

  it("keeps only the latest ten messages", async () => {
    for (let index = 0; index < 12; index += 1) {
      await set_flash(`message-${index}`, "info");
    }

    const messages = decoded_cookie(cookie_store.values.get(FLASH_COOKIE)) as Array<{
      message: string;
    }>;

    expect(messages).toHaveLength(10);
    expect(messages[0].message).toBe("message-2");
    expect(messages[9].message).toBe("message-11");
  });
});

describe("append_flash", () => {
  it("writes the message onto a redirect response", () => {
    const request = new Request("http://localhost/admin/login");
    const response = NextResponse.redirect(new URL("http://localhost/admin/login"));

    append_flash(response, request, "logged out", "success");

    expect(decoded_cookie(response.cookies.get(FLASH_COOKIE)?.value)).toMatchObject([
      { message: "logged out", category: "success" },
    ]);
  });

  it("merges messages already present on the request cookie", () => {
    const request = new Request("http://localhost/admin/login", {
      headers: {
        cookie: `${FLASH_COOKIE}=${encoded_messages([{ message: "earlier", category: "info" }])}`,
      },
    });
    const response = NextResponse.redirect(new URL("http://localhost/admin/login"));

    append_flash(response, request, "later", "danger");

    expect(decoded_cookie(response.cookies.get(FLASH_COOKIE)?.value)).toMatchObject([
      { message: "earlier", category: "info" },
      { message: "later", category: "danger" },
    ]);
  });
});
