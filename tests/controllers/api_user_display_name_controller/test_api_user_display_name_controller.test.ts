import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_display_name: vi.fn(),
    save_display_name: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  user_display_name_service: () => state.service,
}));

import { comment_username_route } from "@/Controllers/api/UserDisplayNameController";
import { NAME_CHANGE_LIMIT_ERROR } from "@/constants/messages";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "7.7.7.7" };
  const init: RequestInit = { method, headers };
  if (body) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${path}`, init);
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("comment_username_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns the stored display name for the visitor", async () => {
    state.service.get_display_name.mockResolvedValue(["Jane", 2]);

    const response = await comment_username_route(request("/api/comment-username"));

    expect(state.service.get_display_name).toHaveBeenCalledWith("7.7.7.7");
    expect(await payload(response)).toEqual({ display_name: "Jane", remaining_changes: 2 });
  });

  it("saves a trimmed display name", async () => {
    state.service.save_display_name.mockResolvedValue(["Jane", 1]);

    const response = await comment_username_route(
      request("/api/comment-username", "POST", { display_name: "  Jane  " }),
    );

    expect(state.service.save_display_name).toHaveBeenCalledWith("7.7.7.7", "Jane");
    expect(await payload(response)).toEqual({
      status: "success",
      display_name: "Jane",
      remaining_changes: 1,
    });
  });

  it("requires a display name", async () => {
    const response = await comment_username_route(
      request("/api/comment-username", "POST", { display_name: "   " }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.display_name).toBe(
      "The display_name field is required.",
    );
    expect(state.service.save_display_name).not.toHaveBeenCalled();
  });

  it("rejects names that are too long", async () => {
    const response = await comment_username_route(
      request("/api/comment-username", "POST", { display_name: "x".repeat(31) }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.display_name).toContain("30 characters or fewer");
  });

  it("returns 429 when the change limit is reached", async () => {
    state.service.save_display_name.mockResolvedValue([null, 0]);

    const response = await comment_username_route(
      request("/api/comment-username", "POST", { display_name: "Jane" }),
    );

    expect(response.status).toBe(429);
    expect(await payload(response)).toEqual({ errors: { _global: NAME_CHANGE_LIMIT_ERROR }, remaining_changes: 0 });
  });
});
