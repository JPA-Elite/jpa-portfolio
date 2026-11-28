import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  comment_service: {
    count_comments_by_gallery: vi.fn(),
  },
  like_service: {
    get_gallery_likes_count_by_id: vi.fn(),
    get_gallery_likes_by_id_and_ip: vi.fn(),
    toggle_gallery_like: vi.fn(),
  },
  clear_cache_by_prefix: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  gallery_comment_service: () => state.comment_service,
  gallery_like_service: () => state.like_service,
}));

vi.mock("@/utils/cache", () => ({
  clear_cache_by_prefix: state.clear_cache_by_prefix,
}));

import {
  add_gallery_like_route,
  get_gallery_likes_count_route,
  get_gallery_likes_counts_batch_route,
} from "@/Controllers/api/GalleryLikeController";
import { GALLERY_LIKE_TOGGLE_MSG } from "@/constants/messages";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "1.1.1.1" };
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

function prime_counts(comment_count: number, like_count: number, liked: boolean): void {
  state.comment_service.count_comments_by_gallery.mockResolvedValue(comment_count);
  state.like_service.get_gallery_likes_count_by_id.mockResolvedValue(like_count);
  state.like_service.get_gallery_likes_by_id_and_ip.mockResolvedValue(
    liked ? { to_dict: () => ({ like: true }) } : null,
  );
}

describe("gallery like count routes", () => {
  beforeEach(() => {
    Object.values(state.comment_service).forEach((mock) => mock.mockReset());
    Object.values(state.like_service).forEach((mock) => mock.mockReset());
  });

  it("returns counts and the visitor like state", async () => {
    prime_counts(3, 7, true);

    const response = await get_gallery_likes_count_route(
      request("/api/gallery-like-count?gallery_id=gallery-1"),
    );

    expect(state.like_service.get_gallery_likes_by_id_and_ip).toHaveBeenCalledWith(
      "gallery-1",
      "1.1.1.1",
      { like: 1 },
    );
    expect(await payload(response)).toEqual({ comment_counts: 3, like_counts: 7, is_liked: true });
  });

  it("reports no like when the visitor has not voted", async () => {
    prime_counts(0, 0, false);

    const response = await get_gallery_likes_count_route(
      request("/api/gallery-like-count?gallery_id=gallery-1"),
    );

    expect(await payload(response)).toEqual({ comment_counts: 0, like_counts: 0, is_liked: false });
  });

  it("returns an empty map for a batch without ids", async () => {
    const response = await get_gallery_likes_counts_batch_route(request("/api/gallery-like-count-batch"));

    expect(await payload(response)).toEqual({ items: {} });
  });

  it("deduplicates batch ids", async () => {
    prime_counts(1, 2, true);

    const response = await get_gallery_likes_counts_batch_route(
      request("/api/gallery-like-count-batch?gallery_ids=a,%20a,b,,b"),
    );

    expect(state.comment_service.count_comments_by_gallery).toHaveBeenCalledTimes(2);
    expect(Object.keys((await payload(response)).items)).toEqual(["a", "b"]);
  });
});

describe("add_gallery_like_route", () => {
  beforeEach(() => {
    Object.values(state.like_service).forEach((mock) => mock.mockReset());
    state.clear_cache_by_prefix.mockReset();
  });

  it("toggles the like and clears the gallery cache", async () => {
    state.like_service.toggle_gallery_like.mockResolvedValue({ liked: true, count: 8 });

    const response = await add_gallery_like_route(
      new Request("http://localhost/api/gallery-like-add", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": "1.1.1.1" },
        body: new URLSearchParams({ gallery_id: JSON.stringify("gallery-1") }).toString(),
      }),
    );

    expect(state.like_service.toggle_gallery_like).toHaveBeenCalledWith("gallery-1", "1.1.1.1");
    expect(await payload(response)).toEqual({
      message: GALLERY_LIKE_TOGGLE_MSG,
      data: { liked: true, count: 8 },
    });
    expect(state.clear_cache_by_prefix).toHaveBeenCalledWith("gallery_");
  });

  it("requires a gallery id", async () => {
    const response = await add_gallery_like_route(
      new Request("http://localhost/api/gallery-like-add", { method: "POST" }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.gallery_id).toBe("The gallery_id field is required.");
  });

  it("maps service failures to a 500", async () => {
    state.like_service.toggle_gallery_like.mockRejectedValue(new Error("boom"));

    const response = await add_gallery_like_route(
      new Request("http://localhost/api/gallery-like-add", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ gallery_id: JSON.stringify("gallery-1") }).toString(),
      }),
    );

    expect(response.status).toBe(500);
    expect(await payload(response)).toEqual({ error: "Error: boom" });
  });
});
