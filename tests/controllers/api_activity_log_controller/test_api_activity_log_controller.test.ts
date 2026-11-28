import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  log_admin_activity: vi.fn(),
  session: {
    get: vi.fn(),
  },
}));

vi.mock("@/Services/ActivityLogService", () => ({
  ActivityLogService: vi.fn(() => ({ log_admin_activity: state.log_admin_activity })),
}));

vi.mock("@/Repositories/ActivityLogRepository", () => ({
  ActivityLogRepository: vi.fn(),
}));

vi.mock("@/security/middleware", () => ({
  admin_login_required: (request: Request, handler: (request: Request, session: unknown) => unknown) =>
    handler(request, state.session as any),
}));

import {
  ACTIVITY_LOG_SKIP_PATHS,
  log_admin_activity,
  with_admin,
} from "@/Controllers/api/activityLog";

function request(path: string, method = "POST", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "10.0.0.1" };
  const init: RequestInit = { method, headers };
  if (body) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${path}`, init);
}

function response(status = 200): Response {
  return new Response(null, { status });
}

describe("log_admin_activity", () => {
  beforeEach(() => {
    state.log_admin_activity.mockReset();
    state.log_admin_activity.mockResolvedValue(undefined);
    state.session.get.mockReset();
    state.session.get.mockReturnValue("user-1");
  });

  it("skips paths outside the admin API", async () => {
    await log_admin_activity(request("/api/music-list"), response(), state.session as any);

    expect(state.log_admin_activity).not.toHaveBeenCalled();
  });

  it("skips read-only requests", async () => {
    await log_admin_activity(request("/admin/api/gallery-list", "GET"), response(), state.session as any);

    expect(state.log_admin_activity).not.toHaveBeenCalled();
  });

  it("skips activity log maintenance paths", async () => {
    for (const path of ACTIVITY_LOG_SKIP_PATHS) {
      await log_admin_activity(request(path), response(), state.session as any);
    }

    expect(state.log_admin_activity).not.toHaveBeenCalled();
  });

  it("records the request details and the session user", async () => {
    await log_admin_activity(
      request("/admin/api/gallery-add", "POST", { title: { en: "Sunset" } }),
      response(201),
      state.session as any,
    );

    const entry = state.log_admin_activity.mock.calls[0][0];
    expect(entry).toMatchObject({
      method: "POST",
      path: "/admin/api/gallery-add",
      status_code: 201,
      remote_addr: "10.0.0.1",
      user_id: "user-1",
      body: { title: { en: "Sunset" } },
    });
    expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });

  it("omits the body and user when unavailable", async () => {
    state.session.get.mockReturnValue(null);

    await log_admin_activity(request("/admin/api/gallery-delete/1", "DELETE"), response(), state.session as any);

    const entry = state.log_admin_activity.mock.calls[0][0];
    expect(entry.body).toBeUndefined();
    expect(entry.user_id).toBeUndefined();
  });

  it("swallows storage failures", async () => {
    state.log_admin_activity.mockRejectedValue(new Error("db down"));

    await expect(
      log_admin_activity(request("/admin/api/gallery-add"), response(), state.session as any),
    ).resolves.toBeUndefined();
  });
});

describe("with_admin", () => {
  beforeEach(() => {
    state.log_admin_activity.mockReset();
    state.log_admin_activity.mockResolvedValue(undefined);
    state.session.get.mockReturnValue("user-1");
  });

  it("runs the handler and logs the result", async () => {
    const handler = vi.fn(async () => new Response(null, { status: 204 }));

    const result = await with_admin(request("/admin/api/gallery-add"), handler);

    expect(handler).toHaveBeenCalledWith(expect.any(Request), state.session as any);
    expect(result.status).toBe(204);
    expect(state.log_admin_activity).toHaveBeenCalledWith(
      expect.objectContaining({ path: "/admin/api/gallery-add", status_code: 204 }),
    );
  });
});
