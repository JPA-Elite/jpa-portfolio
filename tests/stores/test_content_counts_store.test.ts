import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMPTY_CONTENT_COUNTS,
  content_key,
  use_content_counts,
} from "@/stores/content-counts";

function json_response(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

describe("use_content_counts", () => {
  const fetch_mock = vi.fn();

  beforeEach(() => {
    use_content_counts.setState({ counts: {} });
    fetch_mock.mockReset();
    vi.stubGlobal("fetch", fetch_mock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads gallery counts from the batch endpoint", async () => {
    fetch_mock.mockResolvedValue(
      json_response({
        items: {
          a: { like_counts: 3, comment_counts: 2, is_liked: true },
          b: { like_counts: 0, comment_counts: 1, is_liked: false },
        },
      }),
    );

    await use_content_counts.getState().load("gallery", ["a", "b", "a"]);

    const url = new URL(String(fetch_mock.mock.calls[0][0]), "http://localhost");
    expect(url.pathname).toBe("/api/gallery-like/counts/batch");
    expect(url.searchParams.get("gallery_ids")).toBe("a,b");
    expect(use_content_counts.getState().counts).toEqual({
      [content_key("gallery", "a")]: {
        like_counts: 3,
        comment_counts: 2,
        is_liked: true,
      },
      [content_key("gallery", "b")]: {
        like_counts: 0,
        comment_counts: 1,
        is_liked: false,
      },
    });
  });

  it("loads vlog counts with their own endpoint and keys", async () => {
    fetch_mock.mockResolvedValue(
      json_response({ items: { v1: { like_counts: 5, comment_counts: 4, is_liked: false } } }),
    );

    await use_content_counts.getState().load("vlog", ["v1"]);

    const url = new URL(String(fetch_mock.mock.calls[0][0]), "http://localhost");
    expect(url.pathname).toBe("/api/vlog-like/counts/batch");
    expect(url.searchParams.get("vlog_ids")).toBe("v1");
    expect(use_content_counts.getState().counts[content_key("vlog", "v1")]).toEqual({
      like_counts: 5,
      comment_counts: 4,
      is_liked: false,
    });
    expect(use_content_counts.getState().counts).not.toHaveProperty(
      content_key("gallery", "v1"),
    );
  });

  it("falls back to per-item requests when the batch fails", async () => {
    fetch_mock.mockImplementation((input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname.endsWith("/counts/batch")) {
        return Promise.resolve(json_response({}, false));
      }
      return Promise.resolve(
        json_response({
          like_counts: 7,
          comment_counts: Number(url.searchParams.get("gallery_id") === "a" ? 1 : 2),
          is_liked: true,
        }),
      );
    });

    await use_content_counts.getState().load("gallery", ["a", "b"]);

    expect(fetch_mock).toHaveBeenCalledTimes(3);
    expect(use_content_counts.getState().counts[content_key("gallery", "a")]).toEqual({
      like_counts: 7,
      comment_counts: 1,
      is_liked: true,
    });
    expect(use_content_counts.getState().counts[content_key("gallery", "b")].comment_counts).toBe(
      2,
    );
  });

  it("merges batch counts without dropping other entries", async () => {
    fetch_mock.mockResolvedValueOnce(
      json_response({ items: { a: { like_counts: 1, comment_counts: 0, is_liked: false } } }),
    );
    await use_content_counts.getState().load("gallery", ["a"]);

    fetch_mock.mockResolvedValueOnce(
      json_response({ items: { b: { like_counts: 2, comment_counts: 1, is_liked: true } } }),
    );
    await use_content_counts.getState().load("gallery", ["b"]);

    expect(Object.keys(use_content_counts.getState().counts).sort()).toEqual([
      content_key("gallery", "a"),
      content_key("gallery", "b"),
    ]);
  });

  it("sets, patches and removes counts", () => {
    const store = use_content_counts.getState();

    store.set_count("gallery", "a", {
      like_counts: 2,
      comment_counts: 1,
      is_liked: true,
    });
    expect(use_content_counts.getState().counts[content_key("gallery", "a")].is_liked).toBe(true);

    store.patch_count("gallery", "a", { like_counts: 4 });
    expect(use_content_counts.getState().counts[content_key("gallery", "a")]).toEqual({
      like_counts: 4,
      comment_counts: 1,
      is_liked: true,
    });

    store.patch_count("gallery", "missing", { comment_counts: 3 });
    expect(use_content_counts.getState().counts[content_key("gallery", "missing")]).toEqual({
      ...EMPTY_CONTENT_COUNTS,
      comment_counts: 3,
    });

    store.remove_count("gallery", "a");
    expect(use_content_counts.getState().counts).not.toHaveProperty(content_key("gallery", "a"));
  });

  it("adjusts comment counts and never goes below zero", () => {
    const store = use_content_counts.getState();
    store.set_count("vlog", "v1", { like_counts: 0, comment_counts: 1, is_liked: false });

    store.adjust_comments("vlog", "v1", 1);
    expect(use_content_counts.getState().counts[content_key("vlog", "v1")].comment_counts).toBe(2);

    store.adjust_comments("vlog", "v1", -1);
    store.adjust_comments("vlog", "v1", -1);
    store.adjust_comments("vlog", "v1", -1);
    expect(use_content_counts.getState().counts[content_key("vlog", "v1")].comment_counts).toBe(0);

    store.adjust_comments("vlog", "new", 1);
    expect(use_content_counts.getState().counts[content_key("vlog", "new")]).toEqual({
      ...EMPTY_CONTENT_COUNTS,
      comment_counts: 1,
    });
  });

  it("does nothing when there are no ids", async () => {
    await use_content_counts.getState().load("gallery", []);

    expect(fetch_mock).not.toHaveBeenCalled();
    expect(use_content_counts.getState().counts).toEqual({});
  });
});
