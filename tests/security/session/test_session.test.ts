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
    delete: (name: string) => {
      cookie_store.values.delete(name);
    },
  }),
}));

import { SESSION_COOKIE, SessionStore, decode_session, encode_session } from "@/security/session";

describe("session codec", () => {
  it("round-trips session data", () => {
    const raw = encode_session({ user_id: "abc", role: "admin" });

    expect(decode_session(raw)).toEqual({ user_id: "abc", role: "admin" });
  });

  it("rejects tampered or malformed payloads", () => {
    const raw = encode_session({ user_id: "abc" });
    const signature = raw.split(".")[1];
    const tampered = `${Buffer.from('{"user_id":"admin"}').toString("base64url")}.${signature}`;

    expect(decode_session(tampered)).toEqual({});
    expect(decode_session("")).toEqual({});
    expect(decode_session(undefined)).toEqual({});
    expect(decode_session("no-signature")).toEqual({});
    expect(decode_session(`${raw.split(".")[0]}.`)).toEqual({});
  });

  it("ignores non-object payloads", () => {
    const payload = Buffer.from("[1,2,3]").toString("base64url");
    const raw = encode_session({ user_id: "abc" });
    const signature = raw.split(".")[1];

    expect(decode_session(`${payload}.${signature}`)).toEqual({});
  });
});

describe("SessionStore", () => {
  beforeEach(() => {
    cookie_store.values.clear();
  });

  it("writes the cookie only when dirty", async () => {
    const store = await SessionStore.load();

    await store.save();
    expect(cookie_store.values.has(SESSION_COOKIE)).toBe(false);

    store.set("user_id", "abc");
    await store.save();
    expect(decode_session(cookie_store.values.get(SESSION_COOKIE))).toEqual({ user_id: "abc" });
  });

  it("tracks values, defaults, pops and deletes", async () => {
    cookie_store.values.set(SESSION_COOKIE, encode_session({ user_id: "abc", role: "admin" }));
    const store = await SessionStore.load();

    expect(store.get("user_id")).toBe("abc");
    expect(store.get("missing", "fallback")).toBe("fallback");
    expect(store.has("role")).toBe(true);
    expect(store.pop("role")).toBe("admin");
    expect(store.has("role")).toBe(false);

    store.delete("user_id");
    await store.save();

    expect(decode_session(cookie_store.values.get(SESSION_COOKIE))).toEqual({});
  });

  it("collects and drains flashed messages", () => {
    const store = new SessionStore();

    store.flash("first", "success");
    store.flash("second");

    expect(store.get_flashed_messages()).toEqual([
      { message: "first", category: "success" },
      { message: "second", category: "warning" },
    ]);
    expect(store.get_flashed_messages()).toEqual([]);
  });

  it("destroys the session and clears the cookie", async () => {
    cookie_store.values.set(SESSION_COOKIE, encode_session({ user_id: "abc" }));
    const store = await SessionStore.load();

    await store.destroy();

    expect(cookie_store.values.has(SESSION_COOKIE)).toBe(false);
    expect(store.to_dict()).toEqual({});
  });
});
