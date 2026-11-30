import { beforeEach, describe, expect, it, vi } from "vitest";

const cookie_store = vi.hoisted(() => ({
  values: new Map<string, string>(),
}));

const revocation = vi.hoisted(() => ({
  revoked: false,
  before_cutoff: false,
  token_checks: 0,
  cutoff_checks: 0,
}));

vi.mock("@/security/session_revocation", () => ({
  is_session_token_revoked: async () => {
    revocation.token_checks += 1;
    return revocation.revoked;
  },
  session_issued_before_cutoff: async () => {
    revocation.cutoff_checks += 1;
    return revocation.before_cutoff;
  },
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
import { read_session } from "@/security/jwt";

describe("session codec", () => {
  beforeEach(() => {
    process.env.SECRET_KEY = "unit-test-session-secret";
  });

  it("round-trips session data as a signed JWT", async () => {
    const raw = await encode_session({ user_id: "abc", role: "admin" });

    expect(raw.split(".")).toHaveLength(3);
    expect(await decode_session(raw)).toEqual({ user_id: "abc", role: "admin" });
  });

  it("rejects tampered or malformed payloads", async () => {
    const raw = await encode_session({ user_id: "abc" });
    const [header, , signature] = raw.split(".");
    const tampered = `${header}.${Buffer.from('{"user_id":"admin"}').toString("base64url")}.${signature}`;

    expect(await decode_session(tampered)).toEqual({});
    expect(await decode_session("")).toEqual({});
    expect(await decode_session(undefined)).toEqual({});
    expect(await decode_session("no-signature")).toEqual({});
    expect(await decode_session(`${header}.${raw.split(".")[1]}.`)).toEqual({});
  });

  it("rejects tokens signed with another secret", async () => {
    const raw = await encode_session({ user_id: "abc" });
    process.env.SECRET_KEY = "another-unit-test-secret";

    expect(await decode_session(raw)).toEqual({});
  });
});

describe("SessionStore", () => {
  beforeEach(() => {
    cookie_store.values.clear();
    process.env.SECRET_KEY = "unit-test-session-secret";
    revocation.revoked = false;
    revocation.before_cutoff = false;
    revocation.token_checks = 0;
    revocation.cutoff_checks = 0;
  });

  it("writes the cookie only when dirty", async () => {
    const store = await SessionStore.load();

    await store.save();
    expect(cookie_store.values.has(SESSION_COOKIE)).toBe(false);

    store.set("user_id", "abc");
    await store.save();
    expect(await decode_session(cookie_store.values.get(SESSION_COOKIE))).toEqual({
      user_id: "abc",
    });
  });

  it("tracks values, defaults, pops and deletes", async () => {
    cookie_store.values.set(SESSION_COOKIE, await encode_session({ user_id: "abc", role: "admin" }));
    const store = await SessionStore.load();

    expect(store.get("user_id")).toBe("abc");
    expect(store.get("missing", "fallback")).toBe("fallback");
    expect(store.has("role")).toBe(true);
    expect(store.pop("role")).toBe("admin");
    expect(store.has("role")).toBe(false);

    store.delete("user_id");
    await store.save();

    expect(await decode_session(cookie_store.values.get(SESSION_COOKIE))).toEqual({});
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

  it("keeps the jti stable across saves", async () => {
    const store = new SessionStore({ user_id: "abc", role: "admin" }, "fixed-jti");
    store.set("username", "admin");
    await store.save();

    const first = await read_session(cookie_store.values.get(SESSION_COOKIE));
    store.set("username", "renamed");
    await store.save();
    const second = await read_session(cookie_store.values.get(SESSION_COOKIE));

    expect(first.jti).toBe("fixed-jti");
    expect(second.jti).toBe("fixed-jti");
    expect(second.data.username).toBe("renamed");
  });

  it("drops a revoked admin session", async () => {
    cookie_store.values.set(
      SESSION_COOKIE,
      await encode_session({ user_id: "abc", role: "admin" }),
    );
    revocation.revoked = true;

    const store = await SessionStore.load();

    expect(store.to_dict()).toEqual({});
    expect(revocation.token_checks).toBe(1);
  });

  it("drops an admin session issued before the user cutoff", async () => {
    cookie_store.values.set(
      SESSION_COOKIE,
      await encode_session({ user_id: "abc", role: "admin" }),
    );
    revocation.before_cutoff = true;

    const store = await SessionStore.load();

    expect(store.to_dict()).toEqual({});
    expect(revocation.cutoff_checks).toBe(1);
  });

  it("skips revocation checks for non-admin sessions", async () => {
    cookie_store.values.set(
      SESSION_COOKIE,
      await encode_session({ user_id: "abc", role: "user" }),
    );

    const store = await SessionStore.load();

    expect(store.to_dict()).toEqual({ user_id: "abc", role: "user" });
    expect(revocation.token_checks).toBe(0);
    expect(revocation.cutoff_checks).toBe(0);
  });

  it("destroys the session and clears the cookie", async () => {
    cookie_store.values.set(SESSION_COOKIE, await encode_session({ user_id: "abc" }));
    const store = await SessionStore.load();

    await store.destroy();

    expect(cookie_store.values.has(SESSION_COOKIE)).toBe(false);
    expect(store.to_dict()).toEqual({});
  });
});
