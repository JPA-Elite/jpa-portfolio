import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_likes_count: vi.fn(),
    get_dislikes_count: vi.fn(),
    get_user_vote: vi.fn(),
    toggle_vote: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  built_app_like_service: () => state.service,
}));

import {
  built_app_like_counts_route,
  built_app_toggle_vote_route,
} from "@/Controllers/api/BuiltAppLikeController";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "4.4.4.4" };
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

describe("built_app_like_counts_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns counts and the visitor vote", async () => {
    state.service.get_likes_count.mockResolvedValue(11);
    state.service.get_dislikes_count.mockResolvedValue(0);
    state.service.get_user_vote.mockResolvedValue({ is_like: true });

    const response = await built_app_like_counts_route(
      request("/api/built-app-like-counts?app_id=app-1"),
    );

    expect(state.service.get_user_vote).toHaveBeenCalledWith("app-1", "4.4.4.4");
    expect(await payload(response)).toEqual({ like_counts: 11, dislike_counts: 0, user_vote: true });
  });

  it("reports a null vote for new visitors", async () => {
    state.service.get_likes_count.mockResolvedValue(0);
    state.service.get_dislikes_count.mockResolvedValue(0);
    state.service.get_user_vote.mockResolvedValue(null);

    const response = await built_app_like_counts_route(
      request("/api/built-app-like-counts?app_id=app-1"),
    );

    expect((await payload(response)).user_vote).toBeNull();
  });
});

describe("built_app_toggle_vote_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("defaults to a like and returns the outcome", async () => {
    state.service.toggle_vote.mockResolvedValue({ like_counts: 12, dislike_counts: 0 });

    const response = await built_app_toggle_vote_route(
      request("/api/built-app-toggle-vote", "POST", { app_id: "app-1" }),
    );

    expect(state.service.toggle_vote).toHaveBeenCalledWith("app-1", "4.4.4.4", true);
    expect(await payload(response)).toEqual({
      message: "Vote updated",
      data: { like_counts: 12, dislike_counts: 0 },
    });
  });

  it("requires an app id", async () => {
    const response = await built_app_toggle_vote_route(
      request("/api/built-app-toggle-vote", "POST", { is_like: true }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.app_id).toBe("The app_id field is required.");
  });
});
