import { unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_avatar_status: vi.fn(),
    save_avatar: vi.fn(),
  },
  cleanup_uploaded_files: vi.fn(),
  upload_file_to_cloudinary: vi.fn(),
  compress_avatar_image: vi.fn(),
}));

vi.mock("@/Controllers/api/services", () => ({
  user_display_name_service: () => state.service,
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  cleanup_uploaded_files: state.cleanup_uploaded_files,
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
}));

vi.mock("@/utils/media", () => ({
  compress_avatar_image: state.compress_avatar_image,
  media_temp_path: (name: string) =>
    `${process.env.TEMP ?? "/tmp"}/avatar_test_${Date.now()}_${Math.random().toString(36).slice(2)}${String(name).slice(String(name).lastIndexOf("."))}`,
}));

import {
  comment_avatar_route,
  comment_avatar_upload_route,
} from "@/Controllers/api/CommentAvatarController";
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
    state.upload_file_to_cloudinary.mockReset();
    state.compress_avatar_image.mockReset();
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

describe("comment_avatar_upload_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
    state.cleanup_uploaded_files.mockReset();
    state.upload_file_to_cloudinary.mockReset();
    state.compress_avatar_image.mockReset();
  });

  it("uploads the avatar_file field and saves the returned url", async () => {
    const compressed = path.join(os.tmpdir(), `avatar_upload_test_${Date.now()}.webp`);
    await writeFile(compressed, Buffer.from("webp"));

    try {
      state.compress_avatar_image.mockResolvedValue(compressed);
      state.upload_file_to_cloudinary.mockResolvedValue("https://avatar/new.webp");
      state.service.save_avatar.mockResolvedValue(["https://avatar/new.webp", null]);

      const form = new FormData();
      form.append(
        "avatar_file",
        new File([new Uint8Array([137, 80, 78, 71])], "photo.png", { type: "image/png" }),
      );
      const response = await comment_avatar_upload_route(
        new Request("http://localhost/api/comment-avatar/upload", {
          method: "POST",
          headers: { "x-forwarded-for": "9.9.9.9" },
          body: form,
        }),
      );

      expect(response.status).toBe(200);
      expect(await payload(response)).toMatchObject({
        status: "success",
        avatar_url: "https://avatar/new.webp",
      });
      expect(state.service.save_avatar).toHaveBeenCalledWith("9.9.9.9", "https://avatar/new.webp");
      expect(state.upload_file_to_cloudinary).toHaveBeenCalledTimes(1);
    } finally {
      await unlink(compressed).catch(() => void 0);
    }
  });

  it("rejects a request without an avatar_file part", async () => {
    const form = new FormData();
    form.append("avatar", new File([new Uint8Array([1])], "photo.png", { type: "image/png" }));

    const response = await comment_avatar_upload_route(
      new Request("http://localhost/api/comment-avatar/upload", {
        method: "POST",
        headers: { "x-forwarded-for": "9.9.9.9" },
        body: form,
      }),
    );

    expect(response.status).toBe(400);
    expect((await payload(response)).errors.avatar).toBe("Avatar file is required.");
    expect(state.upload_file_to_cloudinary).not.toHaveBeenCalled();
  });
});
