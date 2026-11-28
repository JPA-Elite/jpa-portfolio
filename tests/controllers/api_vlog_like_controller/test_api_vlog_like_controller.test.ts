import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  comment_service: {
    count_comments_by_vlog: vi.fn(),
    count_comments_by_vlog_ids: vi.fn(),
  },
  like_service: {
    get_vlog_likes_count_by_id: vi.fn(),
    get_vlog_likes_by_id_and_ip: vi.fn(),
    get_vlog_likes_counts_by_ids: vi.fn(),
    get_vlog_liked_states_by_ids_and_ip: vi.fn(),
    toggle_vlog_like: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  vlog_comment_service: () => state.comment_service,
  vlog_like_service: () => state.like_service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import {
  add_vlog_like_route,
  get_vlog_likes_count_route,
  get_vlog_likes_counts_batch_route,
} from "@/Controllers/api/VlogLikeController";
import { VIDEO_LIKE_TOGGLE_MSG } from "@/constants/messages";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "3.3.3.3" };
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

describe("vlog like count routes", () => {
  beforeEach(() => {
    Object.values(state.comment_service).forEach((mock) => mock.mockReset());
    Object.values(state.like_service).forEach((mock) => mock.mockReset());
  });

  it("returns counts and the visitor like state", async () => {
    state.comment_service.count_comments_by_vlog.mockResolvedValue(2);
    state.like_service.get_vlog_likes_count_by_id.mockResolvedValue(9);
    state.like_service.get_vlog_likes_by_id_and_ip.mockResolvedValue({
      to_dict: () => ({ like: true }),
    });

    const response = await get_vlog_likes_count_route(request("/api/vlog-like-count?vlog_id=v1"));

    expect(await payload(response)).toEqual({ comment_counts: 2, like_counts: 9, is_liked: true });
  });

  it("defaults to not liked without a stored like", async () => {
    state.comment_service.count_comments_by_vlog.mockResolvedValue(0);
    state.like_service.get_vlog_likes_count_by_id.mockResolvedValue(0);
    state.like_service.get_vlog_likes_by_id_and_ip.mockResolvedValue(null);

    const response = await get_vlog_likes_count_route(request("/api/vlog-like-count?vlog_id=v1"));

    expect(await payload(response)).toEqual({ comment_counts: 0, like_counts: 0, is_liked: false });
  });

  it("returns an empty map for a batch without ids", async () => {
    const response = await get_vlog_likes_counts_batch_route(request("/api/vlog-like-count-batch"));

    expect(await payload(response)).toEqual({ items: {} });
  });

  it("merges batch counts and deduplicates ids", async () => {
    state.comment_service.count_comments_by_vlog_ids.mockResolvedValue({ a: 1 });
    state.like_service.get_vlog_likes_counts_by_ids.mockResolvedValue({ a: 2 });
    state.like_service.get_vlog_liked_states_by_ids_and_ip.mockResolvedValue({ a: true });

    const response = await get_vlog_likes_counts_batch_route(
      request("/api/vlog-like-count-batch?vlog_ids=a,a,b"),
    );

    expect(state.comment_service.count_comments_by_vlog_ids).toHaveBeenCalledWith(["a", "b"]);
    expect(await payload(response)).toEqual({
      items: {
        a: { comment_counts: 1, like_counts: 2, is_liked: true },
        b: { comment_counts: 0, like_counts: 0, is_liked: false },
      },
    });
  });
});

describe("add_vlog_like_route", () => {
  beforeEach(() => {
    Object.values(state.like_service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("toggles the like and clears the vlog cache", async () => {
    state.like_service.toggle_vlog_like.mockResolvedValue({ liked: false, count: 4 });

    const response = await add_vlog_like_route(
      new Request("http://localhost/api/vlog-like-add", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ vlog_id: JSON.stringify("v1") }).toString(),
      }),
    );

    expect(state.like_service.toggle_vlog_like).toHaveBeenCalledWith("v1", "");
    expect(await payload(response)).toEqual({
      message: VIDEO_LIKE_TOGGLE_MSG,
      data: { liked: false, count: 4 },
    });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("vlog_");
  });

  it("requires a vlog id", async () => {
    const response = await add_vlog_like_route(
      new Request("http://localhost/api/vlog-like-add", { method: "POST" }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.vlog_id).toBe("The vlog_id field is required.");
  });

  it("maps service failures to a 500", async () => {
    state.like_service.toggle_vlog_like.mockRejectedValue(new Error("nope"));

    const response = await add_vlog_like_route(
      new Request("http://localhost/api/vlog-like-add", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ vlog_id: JSON.stringify("v1") }).toString(),
      }),
    );

    expect(response.status).toBe(500);
    expect(await payload(response)).toEqual({ error: "Error: nope" });
  });
});
