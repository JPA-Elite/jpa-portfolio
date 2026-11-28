import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  set_calls: [] as Array<[string, unknown]>,
  pop_calls: [] as string[],
  save: vi.fn(async () => {}),
  service: {
    send_otp: vi.fn(),
    verify_otp: vi.fn(),
    get_user_email: vi.fn(),
    get_cooldown_remaining_seconds: vi.fn(),
    update_user_email: vi.fn(),
  },
}));

vi.mock("@/security/session", () => ({
  SessionStore: {
    load: async () => ({
      get: (key: string) => (key in state.values ? state.values[key] : null),
      set: (key: string, value: unknown) => {
        state.set_calls.push([key, value]);
        state.values[key] = value;
      },
      pop: (key: string) => {
        state.pop_calls.push(key);
        delete state.values[key];
        return null;
      },
      save: state.save,
    }),
  },
}));

vi.mock("@/Services/OtpService", () => ({
  OtpService: vi.fn(() => state.service),
}));

import { FACE_VERIFIED_SESSION_KEY } from "@/security/middleware";
import {
  admin_otp_email_get_route,
  admin_otp_email_save_route,
  admin_otp_reset_route,
  admin_otp_send_route,
  admin_otp_verify_route,
} from "@/Controllers/api/AdminOtpController";

function json_request(path: string, body: Record<string, unknown> = {}): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("admin_otp_send_route", () => {
  beforeEach(() => {
    state.values = {};
    state.save.mockClear();
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("rejects unauthenticated requests", async () => {
    const response = await admin_otp_send_route(json_request("/admin/api/otp/send"));

    expect(response.status).toBe(401);
    expect(await payload(response)).toEqual({ ok: false, message: "Not authenticated" });
  });

  it("fails when no OTP email is configured", async () => {
    state.values = { user_id: "user-1" };
    state.service.get_user_email.mockResolvedValue("");

    const response = await admin_otp_send_route(json_request("/admin/api/otp/send"));

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({
      ok: false,
      message: "OTP email not configured. Please set it in Admin Settings.",
    });
  });

  it("sends to an explicit email and falls back to the stored one", async () => {
    state.values = { user_id: "user-1" };
    state.service.send_otp.mockResolvedValue("OTP sent to your email.");
    state.service.get_user_email.mockResolvedValue("stored@example.com");

    const explicit = await admin_otp_send_route(
      json_request("/admin/api/otp/send", { email: "given@example.com" }),
    );
    expect(state.service.send_otp).toHaveBeenLastCalledWith("user-1", "given@example.com");
    expect(await payload(explicit)).toEqual({ ok: true, message: "OTP sent to your email." });

    await admin_otp_send_route(json_request("/admin/api/otp/send"));
    expect(state.service.send_otp).toHaveBeenLastCalledWith("user-1", "stored@example.com");
  });

  it("returns the failure when delivery throws", async () => {
    state.values = { user_id: "user-1" };
    state.service.get_user_email.mockResolvedValue("stored@example.com");
    state.service.send_otp.mockRejectedValue(new Error("SMTP is not configured."));

    const response = await admin_otp_send_route(
      json_request("/admin/api/otp/send", { email: "given@example.com" }),
    );

    expect(await payload(response)).toEqual({ ok: false, message: "Error: SMTP is not configured." });
  });
});

describe("admin_otp_verify_route", () => {
  beforeEach(() => {
    state.values = { user_id: "user-1", _admin_otp_pending: true };
    state.set_calls = [];
    state.pop_calls = [];
    state.save.mockClear();
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("validates the submitted code", async () => {
    const response = await admin_otp_verify_route(json_request("/admin/api/otp/verify", {}));

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.otp).toBe("The otp field is required.");
    expect(state.service.verify_otp).not.toHaveBeenCalled();
  });

  it("marks the session verified and clears the pending gate", async () => {
    state.service.verify_otp.mockResolvedValue({
      ok: true,
      reason: "ok",
      message: "OTP verified",
      attempts_remaining: null,
      retry_after_seconds: null,
    });

    const response = await admin_otp_verify_route(
      json_request("/admin/api/otp/verify", { otp: " 123456 " }),
    );

    expect(state.service.verify_otp).toHaveBeenCalledWith("user-1", "123456");
    expect(state.set_calls).toEqual([[FACE_VERIFIED_SESSION_KEY, true]]);
    expect(state.pop_calls).toEqual(["_admin_otp_pending"]);
    expect(state.save).toHaveBeenCalled();
    expect(await payload(response)).toEqual({ ok: true, message: "OTP verified" });
    expect(response.headers.get("set-cookie") ?? "").toContain("portfolio_flash");
  });

  it("returns the invalid attempt details", async () => {
    state.service.verify_otp.mockResolvedValue({
      ok: false,
      reason: "invalid",
      message: "Incorrect code. Attempts remaining: 2.",
      attempts_remaining: 2,
      retry_after_seconds: null,
    });

    const response = await admin_otp_verify_route(
      json_request("/admin/api/otp/verify", { otp: "000000" }),
    );

    expect(response.status).toBe(403);
    expect(await payload(response)).toEqual({
      ok: false,
      message: "Incorrect code. Attempts remaining: 2.",
      reason: "invalid",
      retry_after_seconds: null,
      attempts_remaining: 2,
    });
  });

  it("maps cooldowns to a rate limit response", async () => {
    state.service.verify_otp.mockResolvedValue({
      ok: false,
      reason: "cooldown",
      message: "Too many invalid attempts.",
      attempts_remaining: 0,
      retry_after_seconds: 30,
    });

    const response = await admin_otp_verify_route(
      json_request("/admin/api/otp/verify", { otp: "000000" }),
    );

    expect(response.status).toBe(429);
    expect((await payload(response)).retry_after_seconds).toBe(30);
  });
});

describe("admin_otp_reset_route", () => {
  beforeEach(() => {
    state.values = { user_id: "user-1", _admin_otp_pending: true, face_verified: true };
    state.pop_calls = [];
    state.save.mockClear();
  });

  it("clears both gate flags and flashes a notice", async () => {
    const response = await admin_otp_reset_route(json_request("/admin/api/otp/reset"));

    expect(state.pop_calls).toEqual([FACE_VERIFIED_SESSION_KEY, "_admin_otp_pending"]);
    expect(state.save).toHaveBeenCalled();
    expect(await payload(response)).toEqual({ ok: true, message: "OTP verification gate cleared" });
    expect(response.headers.get("set-cookie") ?? "").toContain("portfolio_flash");
  });
});

describe("admin_otp_email_route", () => {
  beforeEach(() => {
    state.values = { user_id: "user-1" };
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns the stored email and cooldown", async () => {
    state.service.get_user_email.mockResolvedValue("admin@example.com");
    state.service.get_cooldown_remaining_seconds.mockResolvedValue(15);

    const response = await admin_otp_email_get_route(new Request("http://localhost/admin/api/otp/email"));

    expect(await payload(response)).toEqual({
      ok: true,
      message: "Too many invalid attempts. Please wait 15 seconds and try again.",
      email: "admin@example.com",
      retry_after_seconds: 15,
    });
  });

  it("requires an authenticated admin", async () => {
    state.values = {};

    const response = await admin_otp_email_get_route(new Request("http://localhost/admin/api/otp/email"));

    expect(response.status).toBe(401);
    expect(await payload(response)).toEqual({ ok: false, message: "Not authenticated" });
  });

  it("saves a new OTP email", async () => {
    state.service.update_user_email.mockResolvedValue({});

    const response = await admin_otp_email_save_route(
      json_request("/admin/api/otp/email", { email: " new@example.com " }),
    );

    expect(state.service.update_user_email).toHaveBeenCalledWith("user-1", "new@example.com");
    expect(await payload(response)).toEqual({ ok: true, message: "OTP email updated" });
  });

  it("rejects an empty OTP email", async () => {
    const response = await admin_otp_email_save_route(
      json_request("/admin/api/otp/email", { email: "  " }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.email).toBe("Missing email.");
  });
});
