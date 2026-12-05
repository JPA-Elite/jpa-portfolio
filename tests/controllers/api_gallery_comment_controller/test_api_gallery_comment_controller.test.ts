import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_comments: vi.fn(),
    get_profile: vi.fn(),
    add_comment: vi.fn(),
    toggle_like: vi.fn(),
    delete_comment: vi.fn(),
    delete_all_comments: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  gallery_comment_service_with_display_name: () => state.service,
}));

import {
  gallery_comments_route,
  gallery_delete_all_comments_route,
  gallery_delete_comment_route,
  gallery_like_comment_route,
} from "@/Controllers/api/GalleryCommentController";
import {
  COMMENT_DELETE_ALL_SUCCESS,
  COMMENT_DELETE_FORBIDDEN,
  COMMENT_DELETE_SUCCESS,
  COMMENT_NOT_FOUND_ERROR,
} from "@/constants/messages";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "5.5.5.5" };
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

describe("gallery_comments_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns comments with the visitor profile", async () => {
    state.service.get_comments.mockResolvedValue([[{ _id: "c1" }], 4]);
    state.service.get_profile.mockResolvedValue(["Jane", "https://avatar", 2]);

    const response = await gallery_comments_route(
      request("/api/gallery-comments?gallery_id=g1&page=2&limit=3"),
    );

    expect(state.service.get_comments).toHaveBeenCalledWith("g1", "5.5.5.5", 2, 3);
    expect(await payload(response)).toEqual({
      comments: [{ _id: "c1" }],
      total: 4,
      page: 2,
      limit: 3,
      display_name: "Jane",
      avatar_url: "https://avatar",
      remaining_changes: 2,
    });
  });

  it("serves comment avatars through the media proxy", async () => {
    vi.stubEnv("MEDIA_TOKEN_SECRET", "test-media-secret");
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
    state.service.get_comments.mockResolvedValue([
      [
        {
          _id: "c1",
          avatar_url: "https://res.cloudinary.com/test-cloud/image/upload/v1/avatars/a.webp",
        },
      ],
      1,
    ]);
    state.service.get_profile.mockResolvedValue([
      "Jane",
      "https://res.cloudinary.com/test-cloud/image/upload/v1/avatars/b.webp",
      3,
    ]);

    const response = await gallery_comments_route(
      request("/api/gallery-comments?gallery_id=g1"),
    );

    const data = await payload(response);
    expect(String(data.avatar_url).startsWith("/api/media/")).toBe(true);
    expect(String(data.comments[0].avatar_url).startsWith("/api/media/")).toBe(true);
    vi.unstubAllEnvs();
  });

  it("stores a new comment", async () => {
    state.service.add_comment.mockResolvedValue("comment-1");

    const response = await gallery_comments_route(
      request("/api/gallery-comments", "POST", { gallery_id: "g1", text: "Nice" }),
    );

    expect(state.service.add_comment).toHaveBeenCalledWith("g1", "5.5.5.5", "Nice");
    expect(await payload(response)).toEqual({ status: "success", comment_id: "comment-1" });
  });
});

describe("gallery comment mutations", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("toggles a comment like", async () => {
    state.service.toggle_like.mockResolvedValue({ likes: 2, is_liked: true });

    const response = await gallery_like_comment_route(
      request("/api/gallery-comment-like", "POST", { comment_id: "c1" }),
    );

    expect(state.service.toggle_like).toHaveBeenCalledWith("c1", "5.5.5.5");
    expect(await payload(response)).toEqual({
      status: "success",
      likes: 2,
      is_liked: true,
    });
  });

  it("returns 404 when the comment to like is missing", async () => {
    state.service.toggle_like.mockResolvedValue(null);

    const response = await gallery_like_comment_route(
      request("/api/gallery-comment-like", "POST", { comment_id: "c1" }),
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ status: "error", message: COMMENT_NOT_FOUND_ERROR });
  });

  it("deletes a comment using the path id", async () => {
    state.service.delete_comment.mockResolvedValue(true);

    const response = await gallery_delete_comment_route(
      request("/api/gallery-comment-delete", "POST", { gallery_id: "g1" }),
      "c1",
    );

    expect(state.service.delete_comment).toHaveBeenCalledWith("c1", "5.5.5.5");
    expect(await payload(response)).toEqual({ status: "success", message: COMMENT_DELETE_SUCCESS });
  });

  it("forbids deleting someone else's comment", async () => {
    state.service.delete_comment.mockResolvedValue(false);

    const response = await gallery_delete_comment_route(
      request("/api/gallery-comment-delete", "POST", { gallery_id: "g1" }),
      "c1",
    );

    expect(response.status).toBe(403);
    expect(await payload(response)).toEqual({ status: "error", message: COMMENT_DELETE_FORBIDDEN });
  });

  it("returns 404 when the comment to delete is missing", async () => {
    state.service.delete_comment.mockResolvedValue(null);

    const response = await gallery_delete_comment_route(
      request("/api/gallery-comment-delete", "POST", { gallery_id: "g1" }),
      "c1",
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ status: "error", message: COMMENT_NOT_FOUND_ERROR });
  });

  it("deletes all comments for a visitor", async () => {
    state.service.delete_all_comments.mockResolvedValue(3);

    const response = await gallery_delete_all_comments_route(
      request("/api/gallery-comments-delete-all", "POST", { gallery_id: "g1" }),
    );

    expect(await payload(response)).toEqual({
      status: "success",
      message: COMMENT_DELETE_ALL_SUCCESS,
      deleted: 3,
    });
  });
});
