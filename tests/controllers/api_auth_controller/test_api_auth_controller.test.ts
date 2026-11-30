import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    update_profile: vi.fn(),
  },
  revoke_user_sessions: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  auth_service: () => state.service,
}));

vi.mock("@/security/session_revocation", () => ({
  revoke_user_sessions: state.revoke_user_sessions,
}));

import { update_profile_route } from "@/Controllers/api/AuthController";

function request(body: Record<string, unknown> = {}): Request {
  return new Request("http://localhost/admin/api/update-profile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("update_profile_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.revoke_user_sessions.mockReset();
    state.revoke_user_sessions.mockResolvedValue(true);
  });

  it("returns the updated username", async () => {
    state.service.update_profile.mockResolvedValue({
      status: "ok",
      message: "Profile updated",
      status_code: 200,
      username: "new-admin",
    });

    const response = await update_profile_route(
      request({ user_id: "u1", username: "new-admin", password: "secret" }),
    );

    expect(state.service.update_profile).toHaveBeenCalledWith({
      user_id: "u1",
      username: "new-admin",
      password: "secret",
      profile_image_file: null,
      existing_profile_image: null,
    });
    expect(await payload(response)).toEqual({
      ok: true,
      message: "Profile updated",
      username: "new-admin",
    });
    expect(state.revoke_user_sessions).toHaveBeenCalledWith("u1");
  });

  it("keeps other sessions when the password was not changed", async () => {
    state.service.update_profile.mockResolvedValue({
      status: "ok",
      message: "Profile updated",
      status_code: 200,
      username: "new-admin",
    });

    await update_profile_route(request({ user_id: "u1", username: "new-admin" }));

    expect(state.revoke_user_sessions).not.toHaveBeenCalled();
  });

  it("omits the username when it was not changed", async () => {
    state.service.update_profile.mockResolvedValue({
      status: "error",
      message: "Invalid password",
      status_code: 400,
    });

    const response = await update_profile_route(request({ user_id: "u1" }));

    expect(response.status).toBe(400);
    expect(await payload(response)).toEqual({ ok: false, message: "Invalid password" });
  });
});
