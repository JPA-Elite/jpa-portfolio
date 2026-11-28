import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_avatar_status: vi.fn(),
    save_avatar: vi.fn(),
  },
  cleanup_uploaded_files: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  user_display_name_service: () => state.service,
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  cleanup_uploaded_files: state.cleanup_uploaded_files,
  upload_file_to_cloudinary: vi.fn(),
}));

import { comment_avatar_route } from "@/Controllers/api/CommentAvatarController";
import { AVATAR_CHANGE_LIMIT_ERROR } from "@/constants/messages";
import { PRESET_AVATARS } from "@/constants/avatars";

function request(method: string, body: Record<string, unknown> | null = null): Request {
  const headers: Record<string, string> = { "x-forwarded-for": "9.9.9.9" };
  const init: RequestInit = { method, headers };
  if (body) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  return new Request("http://localhost/api/comment-avatar", init);
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("comment_avatar_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.cleanup_uploaded_files.mockReset();
  });

  it("returns the stored avatar and remaining changes", async () => {
    state.service.get_avatar_status.mockResolvedValue(["https://avatar/one.webp", 18]);

    const response = await comment_avatar_route(request("GET"));

    expect(state.service.get_avatar_status).toHaveBeenCalledWith("9.9.9.9");
    expect(await payload(response)).toEqual({
      avatar_url: "https://avatar/one.webp",
      remaining_avatar_changes: 18,
    });
  });

  it("saves a preset avatar and removes the previous upload", async () => {
    state.service.save_avatar.mockResolvedValue([PRESET_AVATARS[0], "https://old/avatar.webp"]);

    const response = await comment_avatar_route(
      request("POST", { avatar_url: PRESET_AVATARS[0] }),
    );

    expect(state.service.save_avatar).toHaveBeenCalledWith("9.9.9.9", PRESET_AVATARS[0]);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://old/avatar.webp");
    expect(await payload(response)).toEqual({ status: "success", avatar_url: PRESET_AVATARS[0] });
  });

  it("rejects an unknown avatar choice", async () => {
    const response = await comment_avatar_route(request("POST", { avatar_url: "nope.svg" }));

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.avatar_url).toBe("Invalid avatar selection.");
    expect(state.service.save_avatar).not.toHaveBeenCalled();
  });

  it("rejects an empty avatar choice", async () => {
    const response = await comment_avatar_route(request("POST", { avatar_url: "  " }));

    expect((await payload(response)).errors.avatar_url).toBe("The avatar_url field is required.");
  });

  it("returns 429 when the change limit is reached", async () => {
    state.service.save_avatar.mockResolvedValue([null, 0]);

    const response = await comment_avatar_route(
      request("POST", { avatar_url: PRESET_AVATARS[1] }),
    );

    expect(response.status).toBe(429);
    expect(await payload(response)).toEqual({
      errors: { avatar_url: AVATAR_CHANGE_LIMIT_ERROR },
      code: "avatar_limit_reached",
      remaining_avatar_changes: 0,
    });
  });

  it("returns early when deleting without an avatar", async () => {
    state.service.get_avatar_status.mockResolvedValue([null, 5]);

    const response = await comment_avatar_route(request("DELETE"));

    expect(state.service.save_avatar).not.toHaveBeenCalled();
    expect(await payload(response)).toEqual({ status: "success", avatar_url: null });
  });

  it("clears the avatar and the previous upload", async () => {
    state.service.get_avatar_status.mockResolvedValue(["https://avatar/one.webp", 2]);
    state.service.save_avatar.mockResolvedValue([null, "https://avatar/one.webp"]);

    const response = await comment_avatar_route(request("DELETE"));

    expect(state.service.save_avatar).toHaveBeenCalledWith("9.9.9.9", null);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://avatar/one.webp");
    expect(await payload(response)).toEqual({ status: "success", avatar_url: null });
  });

  it("blocks deleting when the change limit is reached", async () => {
    state.service.get_avatar_status.mockResolvedValue(["https://avatar/one.webp", 0]);

    const response = await comment_avatar_route(request("DELETE"));

    expect(response.status).toBe(429);
    expect((await payload(response)).code).toBe("avatar_limit_reached");
  });
});
