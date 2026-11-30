import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: {
    values: {} as Record<string, unknown>,
    save: vi.fn(async () => {}),
    get(key: string) {
      return key in this.values ? this.values[key] : null;
    },
  },
}));

vi.mock("@/security/session", () => ({
  SessionStore: {
    load: async () => state.session,
  },
}));

import {
  FACE_VERIFICATION_REQUIRED_ERROR,
  LOGIN_ACCESS_ERROR,
  NOT_AUTHENTICATED_ERROR,
  PERMISSION_ACCESS_PAGE_ERROR,
} from "@/constants/messages";
import {
  ADMIN_FACE_PATH,
  ADMIN_LOGIN_PATH,
  admin_login_required,
  is_admin_authenticated,
  is_face_verified,
} from "@/security/middleware";
import { FLASH_COOKIE } from "@/security/flash";

function flash_messages(response: Response): Array<{ message: string; category: string }> {
  const raw = (response as { cookies?: { get(name: string): { value: string } | undefined } })
    .cookies?.get(FLASH_COOKIE)?.value;

  if (!raw) {
    return [];
  }
  return JSON.parse(decodeURIComponent(raw));
}

describe("admin_login_required", () => {
  beforeEach(() => {
    state.session.values = {};
    state.session.save.mockClear();
  });

  it("redirects visitors without a session to the login page", async () => {
    const request = new Request("http://localhost/admin/dashboard");
    const handler = vi.fn(async () => new Response("ok"));

    const response = await admin_login_required(request, handler);

    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost${ADMIN_LOGIN_PATH}`);
    expect(flash_messages(response)).toEqual([
      { message: LOGIN_ACCESS_ERROR, category: "warning" },
    ]);
  });

  it("redirects authenticated non-admins back to the login page", async () => {
    state.session.values = { user_id: "user-1", role: "user" };
    const request = new Request("http://localhost/admin/dashboard");

    const response = await admin_login_required(request, async () => new Response("ok"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost${ADMIN_LOGIN_PATH}`);
    expect(flash_messages(response)).toEqual([
      { message: PERMISSION_ACCESS_PAGE_ERROR, category: "danger" },
    ]);
  });

  it("returns 401 JSON for unauthenticated admin API calls", async () => {
    const handler = vi.fn(async () => new Response("ok"));

    const response = await admin_login_required(
      new Request("http://localhost/admin/api/music-list"),
      handler,
    );

    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, message: NOT_AUTHENTICATED_ERROR });
  });

  it("returns 403 JSON for authenticated non-admin API calls", async () => {
    state.session.values = { user_id: "user-1", role: "user" };

    const response = await admin_login_required(
      new Request("http://localhost/admin/api/music-list"),
      async () => new Response("ok"),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      ok: false,
      message: PERMISSION_ACCESS_PAGE_ERROR,
    });
  });

  it("returns 403 JSON for admin API calls before face verification", async () => {
    state.session.values = { user_id: "admin-1", role: "admin" };

    const response = await admin_login_required(
      new Request("http://localhost/admin/api/music-list"),
      async () => new Response("ok"),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      ok: false,
      message: FACE_VERIFICATION_REQUIRED_ERROR,
      reason: "face_verification_required",
    });
    expect(state.session.save).not.toHaveBeenCalled();
  });

  it("sends unverified admins to the face recognition gate", async () => {
    state.session.values = { user_id: "admin-1", role: "admin" };
    const request = new Request("http://localhost/admin/dashboard");

    const response = await admin_login_required(request, async () => new Response("ok"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost${ADMIN_FACE_PATH}`);
    expect(state.session.save).toHaveBeenCalled();
  });

  it("allows the OTP endpoints before face verification", async () => {
    state.session.values = { user_id: "admin-1", role: "admin" };
    const paths = [
      "/admin/api/otp/send",
      "/admin/api/otp/verify",
      "/admin/api/otp/reset",
      "/admin/api/otp/email",
      "/admin/api/face/register",
    ];

    for (const path of paths) {
      const handler = vi.fn(async () => new Response("ok"));
      const response = await admin_login_required(new Request(`http://localhost${path}`), handler);

      expect(handler).toHaveBeenCalledTimes(1);
      expect(await response.text()).toBe("ok");
    }
  });

  it("runs the handler for verified admins", async () => {
    state.session.values = { user_id: "admin-1", role: "admin", face_verified: true };
    const handler = vi.fn(async () => new Response("dashboard"));

    const response = await admin_login_required(
      new Request("http://localhost/admin/dashboard"),
      handler,
    );

    expect(handler).toHaveBeenCalledTimes(1);
    expect(await response.text()).toBe("dashboard");
    expect(state.session.save).not.toHaveBeenCalled();
  });
});

describe("session helpers", () => {
  it("detects authenticated admins", () => {
    state.session.values = { user_id: "admin-1", role: "admin" };
    expect(is_admin_authenticated(state.session as never)).toBe(true);

    state.session.values = { user_id: "admin-1", role: "user" };
    expect(is_admin_authenticated(state.session as never)).toBe(false);

    state.session.values = {};
    expect(is_admin_authenticated(state.session as never)).toBe(false);
  });

  it("detects face verification", () => {
    state.session.values = { face_verified: true };
    expect(is_face_verified(state.session as never)).toBe(true);

    state.session.values = {};
    expect(is_face_verified(state.session as never)).toBe(false);
  });
});
