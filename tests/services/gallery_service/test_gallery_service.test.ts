import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  upload_file_to_cloudinary: vi.fn(),
  cleanup_uploaded_files: vi.fn(),
}));

vi.mock("@/utils/cloudinaryUpload", () => ({
  upload_file_to_cloudinary: state.upload_file_to_cloudinary,
  cleanup_uploaded_files: state.cleanup_uploaded_files,
}));

import { GalleryService } from "@/Services/GalleryService";
import { Gallery } from "@/Models/Gallery";
import { SortOrder } from "@/core/configurations";

function repository() {
  return {
    get_gallery_by_id: vi.fn(),
    get_paginated_gallery_list: vi.fn(),
    add_gallery: vi.fn(),
    update_gallery: vi.fn(),
    delete_gallery: vi.fn(),
    search_gallery_paginated: vi.fn(),
    get_all_tags: vi.fn(),
  };
}

function image_file(name = "pic.png"): File {
  return new File(["image-bytes"], name, { type: "image/png" });
}

describe("GalleryService", () => {
  let repo: ReturnType<typeof repository>;
  let service: GalleryService;

  beforeEach(() => {
    repo = repository();
    service = new GalleryService(repo as any);
    state.upload_file_to_cloudinary.mockReset();
    state.cleanup_uploaded_files.mockReset();
    state.cleanup_uploaded_files.mockResolvedValue(undefined);
  });

  it("maps paginated documents to Gallery instances", async () => {
    repo.get_paginated_gallery_list.mockResolvedValue([
      [{ _id: "g1", title: { en: "Sunset" }, tags: ["sky"] }],
      4,
    ]);

    const [items, total] = await service.get_paginated_gallery_list(2, 10, SortOrder.ASC);

    expect(repo.get_paginated_gallery_list).toHaveBeenCalledWith(2, 10, SortOrder.ASC);
    expect(items[0]).toBeInstanceOf(Gallery);
    expect(items[0].title).toEqual({ en: "Sunset" });
    expect(total).toBe(4);
  });

  it("uploads the image and stores the gallery", async () => {
    repo.add_gallery.mockResolvedValue("g1");
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/pic.webp");

    const data: Record<string, any> = { title: { en: "Sunset" }, gallery_file: image_file() };
    const gallery_id = await service.add_gallery(data);

    expect(state.upload_file_to_cloudinary).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ filename: "pic.png" }),
    );
    expect(data.gallery_file).toBeUndefined();
    const stored = repo.add_gallery.mock.calls[0][0];
    expect(stored).toBeInstanceOf(Gallery);
    expect(stored.image_url).toBe("https://cloud/pic.webp");
    expect(gallery_id).toBe("g1");
  });

  it("generates an id and a null image when no file is given", async () => {
    repo.add_gallery.mockResolvedValue("g2");

    await service.add_gallery({ title: { en: "No image" } });

    const stored = repo.add_gallery.mock.calls[0][0];
    expect(stored.id).toEqual(expect.any(String));
    expect(stored.image_url).toBeNull();
    expect(state.upload_file_to_cloudinary).not.toHaveBeenCalled();
  });

  it("propagates store failures", async () => {
    repo.add_gallery.mockRejectedValue(new Error("db down"));
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/pic.webp");

    await expect(
      service.add_gallery({ title: { en: "Sunset" }, gallery_file: image_file() }),
    ).rejects.toThrow("db down");
    expect(repo.add_gallery.mock.calls[0][0].image_url).toBe("https://cloud/pic.webp");
  });

  it("returns false when updating a missing gallery", async () => {
    repo.get_gallery_by_id.mockResolvedValue(null);

    const updated = await service.update_gallery("missing", { title: { en: "Nope" } });

    expect(updated).toBe(false);
    expect(repo.update_gallery).not.toHaveBeenCalled();
  });

  it("keeps existing fields and image when no replacement is provided", async () => {
    repo.get_gallery_by_id.mockResolvedValue({
      _id: "g1",
      id: 7,
      title: { en: "Old" },
      description: { en: "Old desc" },
      tags: ["old"],
      image_url: "https://cloud/old.webp",
    });
    repo.update_gallery.mockResolvedValue(true);

    const updated = await service.update_gallery("g1", { title: { en: "New" } });

    const payload = repo.update_gallery.mock.calls[0][1];
    expect(updated).toBe(true);
    expect(payload.title).toEqual({ en: "New" });
    expect(payload.description).toEqual({ en: "Old desc" });
    expect(payload.image_url).toBe("https://cloud/old.webp");
  });

  it("replaces the image and removes the previous upload", async () => {
    repo.get_gallery_by_id.mockResolvedValue({
      _id: "g1",
      image_url: "https://cloud/old.webp",
      title: {},
      description: {},
      tags: [],
    });
    repo.update_gallery.mockResolvedValue(true);
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/new.webp");

    await service.update_gallery("g1", { gallery_file: image_file("new.png") });

    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://cloud/old.webp");
    expect(repo.update_gallery.mock.calls[0][1].image_url).toBe("https://cloud/new.webp");
  });

  it("propagates update failures after uploading the replacement", async () => {
    repo.get_gallery_by_id.mockResolvedValue({ _id: "g1", image_url: null, title: {}, description: {}, tags: [] });
    repo.update_gallery.mockRejectedValue(new Error("db down"));
    state.upload_file_to_cloudinary.mockResolvedValue("https://cloud/new.webp");

    await expect(
      service.update_gallery("g1", { gallery_file: image_file("new.png") }),
    ).rejects.toThrow("db down");
    expect(repo.update_gallery.mock.calls[0][1].image_url).toBe("https://cloud/new.webp");
  });

  it("deletes the image and the document", async () => {
    repo.get_gallery_by_id.mockResolvedValue({ _id: "g1", image_url: "https://cloud/pic.webp" });
    repo.delete_gallery.mockResolvedValue(true);

    const deleted = await service.delete_gallery("g1");

    expect(state.cleanup_uploaded_files).toHaveBeenCalledWith(null, "https://cloud/pic.webp");
    expect(repo.delete_gallery).toHaveBeenCalledWith("g1");
    expect(deleted).toBe(true);
  });

  it("returns false when deleting a missing gallery", async () => {
    repo.get_gallery_by_id.mockResolvedValue(null);

    expect(await service.delete_gallery("missing")).toBe(false);
    expect(state.cleanup_uploaded_files).not.toHaveBeenCalled();
  });

  it("maps search results and forwards the arguments", async () => {
    repo.search_gallery_paginated.mockResolvedValue([[{ _id: "g1", title: { en: "Sun" } }], 1]);

    const [items, total] = await service.search_gallery_paginated(
      "sun",
      ["sky"],
      "en",
      1,
      10,
      SortOrder.DESC,
    );

    expect(repo.search_gallery_paginated).toHaveBeenCalledWith("sun", ["sky"], "en", 1, 10, SortOrder.DESC);
    expect(items[0]).toBeInstanceOf(Gallery);
    expect(total).toBe(1);
  });

  it("delegates tag lookup", async () => {
    repo.get_all_tags.mockResolvedValue(["sky"]);

    expect(await service.get_all_tags(10)).toEqual(["sky"]);
    expect(repo.get_all_tags).toHaveBeenCalledWith(10);
  });
});
