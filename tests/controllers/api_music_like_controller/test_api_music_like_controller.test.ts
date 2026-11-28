import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_likes_count: vi.fn(),
    get_dislikes_count: vi.fn(),
    get_user_vote: vi.fn(),
    get_likes_counts_by_ids: vi.fn(),
    get_dislikes_counts_by_ids: vi.fn(),
    toggle_vote: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  music_like_service: () => state.service,
}));

import {
  music_like_counts_batch_route,
  music_like_counts_route,
  music_toggle_vote_route,
} from "@/Controllers/api/MusicLikeController";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "2.2.2.2" };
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

describe("music_like_counts_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns counts and the visitor vote", async () => {
    state.service.get_likes_count.mockResolvedValue(5);
    state.service.get_dislikes_count.mockResolvedValue(1);
    state.service.get_user_vote.mockResolvedValue({ is_like: false });

    const response = await music_like_counts_route(
      request("/api/music-like-counts?music_id=music-1"),
    );

    expect(state.service.get_user_vote).toHaveBeenCalledWith("music-1", "2.2.2.2");
    expect(await payload(response)).toEqual({ like_counts: 5, dislike_counts: 1, user_vote: false });
  });

  it("reports a null vote for first-time visitors", async () => {
    state.service.get_likes_count.mockResolvedValue(0);
    state.service.get_dislikes_count.mockResolvedValue(0);
    state.service.get_user_vote.mockResolvedValue(null);

    const response = await music_like_counts_route(
      request("/api/music-like-counts?music_id=music-1"),
    );

    expect((await payload(response)).user_vote).toBeNull();
  });
});

describe("music_like_counts_batch_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns an empty map without ids", async () => {
    const response = await music_like_counts_batch_route(request("/api/music-like-counts-batch"));

    expect(await payload(response)).toEqual({ items: {} });
  });

  it("maps per-track counts and falls back to zero", async () => {
    state.service.get_likes_counts_by_ids.mockResolvedValue({ a: 3 });
    state.service.get_dislikes_counts_by_ids.mockResolvedValue({});
    state.service.get_user_vote.mockImplementation(async (music_id: string) =>
      music_id === "a" ? { is_like: true } : null,
    );

    const response = await music_like_counts_batch_route(
      request("/api/music-like-counts-batch?music_ids=a,b"),
    );

    expect(await payload(response)).toEqual({
      items: {
        a: { like_counts: 3, dislike_counts: 0, user_vote: true },
        b: { like_counts: 0, dislike_counts: 0, user_vote: null },
      },
    });
  });

  it("caps the batch at 50 ids", async () => {
    state.service.get_likes_counts_by_ids.mockResolvedValue({});
    state.service.get_dislikes_counts_by_ids.mockResolvedValue({});

    const ids = Array.from({ length: 60 }, (_, index) => `m${index}`).join(",");
    await music_like_counts_batch_route(request(`/api/music-like-counts-batch?music_ids=${ids}`));

    expect(state.service.get_likes_counts_by_ids.mock.calls[0][0]).toHaveLength(50);
  });
});

describe("music_toggle_vote_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("parses the vote and returns the outcome", async () => {
    state.service.toggle_vote.mockResolvedValue({ like_counts: 4, dislike_counts: 0 });

    const response = await music_toggle_vote_route(
      request("/api/music-toggle-vote", "POST", { music_id: "music-1", is_like: false }),
    );

    expect(state.service.toggle_vote).toHaveBeenCalledWith("music-1", "2.2.2.2", false);
    expect(await payload(response)).toEqual({
      message: "Vote updated",
      data: { like_counts: 4, dislike_counts: 0 },
    });
  });

  it("requires a music id", async () => {
    const response = await music_toggle_vote_route(
      request("/api/music-toggle-vote", "POST", { is_like: true }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.music_id).toBe("The music_id field is required.");
  });
});
