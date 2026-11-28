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
  vlog_comment_service_with_display_name: () => state.service,
}));

import {
  vlog_comments_route,
  vlog_delete_all_comments_route,
  vlog_delete_comment_route,
  vlog_like_comment_route,
} from "@/Controllers/api/VlogCommentController";
import {
  COMMENT_DELETE_ALL_SUCCESS,
  COMMENT_DELETE_FORBIDDEN,
  COMMENT_DELETE_SUCCESS,
  COMMENT_NOT_FOUND_ERROR,
} from "@/constants/messages";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "6.6.6.6" };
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

describe("vlog_comments_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns comments with the visitor profile", async () => {
    state.service.get_comments.mockResolvedValue([[{ _id: "c1" }], 1]);
    state.service.get_profile.mockResolvedValue(["Jane", null, 3]);

    const response = await vlog_comments_route(
      request("/api/vlog-comments?vlog_id=v1&page=1&limit=5"),
    );

    expect(state.service.get_comments).toHaveBeenCalledWith("v1", "6.6.6.6", 1, 5);
    expect(await payload(response)).toEqual({
      comments: [{ _id: "c1" }],
      total: 1,
      page: 1,
      limit: 5,
      display_name: "Jane",
      avatar_url: null,
      remaining_changes: 3,
    });
  });

  it("stores a new comment", async () => {
    state.service.add_comment.mockResolvedValue("comment-2");

    const response = await vlog_comments_route(
      request("/api/vlog-comments", "POST", { vlog_id: "v1", text: "Nice" }),
    );

    expect(state.service.add_comment).toHaveBeenCalledWith("v1", "6.6.6.6", "Nice");
    expect(await payload(response)).toEqual({ status: "success", comment_id: "comment-2" });
  });
});

describe("vlog comment mutations", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("toggles a comment like", async () => {
    state.service.toggle_like.mockResolvedValue({ likes: 5, is_liked: false });

    const response = await vlog_like_comment_route(
      request("/api/vlog-comment-like", "POST", { comment_id: "c1" }),
    );

    expect(await payload(response)).toEqual({ status: "success", likes: 5, is_liked: false });
  });

  it("returns 404 when the comment to like is missing", async () => {
    state.service.toggle_like.mockResolvedValue(undefined);

    const response = await vlog_like_comment_route(
      request("/api/vlog-comment-like", "POST", { comment_id: "c1" }),
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ status: "error", message: COMMENT_NOT_FOUND_ERROR });
  });

  it("deletes a comment using the path id", async () => {
    state.service.delete_comment.mockResolvedValue(true);

    const response = await vlog_delete_comment_route(
      request("/api/vlog-comment-delete", "POST", { vlog_id: "v1" }),
      "c1",
    );

    expect(state.service.delete_comment).toHaveBeenCalledWith("c1", "6.6.6.6");
    expect(await payload(response)).toEqual({ status: "success", message: COMMENT_DELETE_SUCCESS });
  });

  it("forbids deleting someone else's comment", async () => {
    state.service.delete_comment.mockResolvedValue(false);

    const response = await vlog_delete_comment_route(
      request("/api/vlog-comment-delete", "POST", { vlog_id: "v1" }),
      "c1",
    );

    expect(response.status).toBe(403);
    expect(await payload(response)).toEqual({ status: "error", message: COMMENT_DELETE_FORBIDDEN });
  });

  it("deletes all comments for a visitor", async () => {
    state.service.delete_all_comments.mockResolvedValue(2);

    const response = await vlog_delete_all_comments_route(
      request("/api/vlog-comments-delete-all", "POST", { vlog_id: "v1" }),
    );

    expect(await payload(response)).toEqual({
      status: "success",
      message: COMMENT_DELETE_ALL_SUCCESS,
      deleted: 2,
    });
  });
});
