import { beforeEach, describe, expect, it } from "vitest";
import { sign_session, verify_session } from "@/security/jwt";

describe("jwt session codec", () => {
  beforeEach(() => {
    process.env.SECRET_KEY = "unit-test-session-secret";
  });

  it("drops reserved claims from the session payload", async () => {
    const raw = await sign_session({ user_id: "abc", iss: "spoofed", exp: 1, sub: "other" });

    expect(await verify_session(raw)).toEqual({ user_id: "abc" });
  });

  it("rejects expired tokens", async () => {
    const raw = await sign_session({ user_id: "abc" }, -1);

    expect(await verify_session(raw)).toEqual({});
  });

  it("returns an empty session for missing tokens", async () => {
    expect(await verify_session(null)).toEqual({});
    expect(await verify_session(undefined)).toEqual({});
    expect(await verify_session("")).toEqual({});
  });

  it("keeps the face verification flag readable", async () => {
    const raw = await sign_session({ user_id: "abc", role: "admin", face_verified: true });

    expect(await verify_session(raw)).toEqual({
      user_id: "abc",
      role: "admin",
      face_verified: true,
    });
  });
});
