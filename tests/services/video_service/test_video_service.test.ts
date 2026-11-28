import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  upload_file_to_cloudinary: vi.fn(),
  cleanup_uploaded_files: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

import { VideoService } from "@/Services/VideoService";
import { Video } from "@/Models/Video";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_video_by_id: vi.fn(),
    get_paginated_video_list: vi.fn(),
    add_video: vi.fn(),
    update_video: vi.fn(),
    delete_video: vi.fn(),
    search_video_paginated: vi.fn(),
    get_all_tags: vi.fn(),
  };
}

function video_file(name = "clip.mp4"): File {
  return new File(["video-bytes"], name, { type: "video/mp4" });
}

describe("VideoService", () => {
  let repo: ReturnType<typeof repository>;
  let service: VideoService;

  beforeEach(() => {
    repo = repository();
    service = new VideoService(repo as any);
    state.upload_file_to_cloudinary.mockReset();
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
  });

  it("maps paginated documents to Video instances", async () => {
    repo.get_paginated_video_list.mockResolvedValue([[{ _id: "v1", title: { en: "Trip" } }], 2]);

    const [items, total] = await service.get_paginated_video_list(1, 5);

    expect(repo.get_paginated_video_list).toHaveBeenCalledWith(1, 5, SortOrder.DESC);
    expect(items[0]).toBeInstanceOf(Video);
    expect(items[0].title).toEqual({ en: "Trip" });
    expect(total).toBe(2);
  });

  it("uploads the video file and stores the document", async () => {
    repo.add_video.mockResolvedValue("v1");
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/clip.mp4");

    const data: Record<string, any> = { title: { en: "Trip" }, video_file: video_file() };
    const video_id = await service.add_video(data);

    expect(state.upload_file_to_cloudinary).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ filename: "clip.mp4" }),
    );
    expect(data.video_file).toBeUndefined();
    expect(repo.add_video.mock.calls[0][0].video_url).toBe("https://cloud/clip.mp4");
    expect(video_id).toBe("v1");
  });

  it("propagates store failures", async () => {
    repo.add_video.mockRejectedValue(new Error("db down"));
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/clip.mp4");

    await expect(service.add_video({ video_file: video_file() })).rejects.toThrow("db down");
    expect(repo.add_video.mock.calls[0][0].video_url).toBe("https://cloud/clip.mp4");
  });

  it("returns false when updating a missing video", async () => {
    repo.get_video_by_id.mockResolvedValue(null);

    expect(await service.update_video("missing", {})).toBe(false);
    expect(repo.update_video).not.toHaveBeenCalled();
  });

  it("keeps existing fields when updating without a replacement file", async () => {
    repo.get_video_by_id.mockResolvedValue({
      _id: "v1",
      id: 3,
      title: { en: "Old" },
      description: { en: "Desc" },
      tags: ["old"],
      video_url: "https://cloud/old.mp4",
    });
    repo.update_video.mockResolvedValue(true);

    await service.update_video("v1", { title: { en: "New" } });

    const payload = repo.update_video.mock.calls[0][1];
    expect(payload.title).toEqual({ en: "New" });
    expect(payload.description).toEqual({ en: "Desc" });
    expect(payload.video_url).toBe("https://cloud/old.mp4");
  });

  it("replaces the video file and removes the previous upload", async () => {
    repo.get_video_by_id.mockResolvedValue({
      _id: "v1",
      title: {},
      description: {},
      tags: [],
      video_url: "https://cloud/old.mp4",
    });
    repo.update_video.mockResolvedValue(true);
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/new.mp4");

    await service.update_video("v1", { video_file: video_file("new.mp4") });

    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith("https://cloud/old.mp4", null);
    expect(repo.update_video.mock.calls[0][1].video_url).toBe("https://cloud/new.mp4");
  });

  it("deletes the stored file and document", async () => {
    repo.get_video_by_id.mockResolvedValue({ _id: "v1", video_url: "https://cloud/clip.mp4" });
    repo.delete_video.mockResolvedValue(true);

    expect(await service.delete_video("v1")).toBe(true);
    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith("https://cloud/clip.mp4", null);
  });

  it("maps search results", async () => {
    repo.search_video_paginated.mockResolvedValue([[{ _id: "v1", title: { en: "Trip" } }], 1]);

    const [items, total] = await service.search_video_paginated("trip", null, "en", 1, 10, SortOrder.ASC);

    expect(items[0]).toBeInstanceOf(Video);
    expect(total).toBe(1);
  });
});
