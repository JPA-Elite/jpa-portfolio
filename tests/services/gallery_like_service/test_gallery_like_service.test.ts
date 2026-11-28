import { beforeEach, describe, expect, it, vi } from "vitest";

import { GalleryLikeService } from "@/Services/GalleryLikeService";
import { GalleryLike } from "@/Models/GalleryLike";

function repository() {
  return {
    get_gallery_likes_count_by_id: vi.fn(),
    get_gallery_likes_by_id_and_ip: vi.fn(),
    add_gallery_like: vi.fn(),
    update_gallery_like: vi.fn(),
  };
}

describe("GalleryLikeService", () => {
  let repo: ReturnType<typeof repository>;
  let service: GalleryLikeService;

  beforeEach(() => {
    repo = repository();
    service = new GalleryLikeService(repo as any);
  });

  it("returns the like count", async () => {
    repo.get_gallery_likes_count_by_id.mockResolvedValue(4);

    expect(await service.get_gallery_likes_count_by_id("g1")).toBe(4);
  });

  it("maps a stored like and normalizes the ip", async () => {
    repo.get_gallery_likes_by_id_and_ip.mockResolvedValue({ gallery_id: "g1", like: true });

    const like = await service.get_gallery_likes_by_id_and_ip("g1", "1.1.1.1, 2.2.2.2", { like: 1 });

    expect(repo.get_gallery_likes_by_id_and_ip).toHaveBeenCalledWith("g1", "1.1.1.1", { like: 1 });
    expect(like).toBeInstanceOf(GalleryLike);
    expect(like?.like).toBe(true);
  });

  it("returns null without a stored like", async () => {
    repo.get_gallery_likes_by_id_and_ip.mockResolvedValue(null);

    expect(await service.get_gallery_likes_by_id_and_ip("g1", "1.1.1.1")).toBeNull();
  });

  it("normalizes the ip before adding", async () => {
    repo.add_gallery_like.mockResolvedValue("like-1");

    const data: Record<string, any> = { gallery_id: "g1", ip_address: "1.1.1.1, 2.2.2.2" };
    const id = await service.add_gallery_like(data);

    expect(data.ip_address).toBe("1.1.1.1");
    expect(repo.add_gallery_like.mock.calls[0][0]).toBeInstanceOf(GalleryLike);
    expect(id).toBe("like-1");
  });

  it("creates a like on the first toggle", async () => {
    repo.get_gallery_likes_by_id_and_ip.mockResolvedValue(null);
    repo.add_gallery_like.mockResolvedValue("like-1");

    const outcome = await service.toggle_gallery_like("g1", "1.1.1.1, 2.2.2.2");

    expect(outcome).toEqual({
      _id: "like-1",
      gallery_id: "g1",
      ip_address: "1.1.1.1",
      like: true,
      created: true,
    });
  });

  it("flips an existing like", async () => {
    repo.get_gallery_likes_by_id_and_ip.mockResolvedValue({
      _id: "like-1",
      gallery_id: "g1",
      ip_address: "1.1.1.1",
      like: true,
    });
    repo.update_gallery_like.mockResolvedValue(true);

    const outcome = await service.toggle_gallery_like("g1", "1.1.1.1");

    expect(outcome).toEqual({
      _id: "like-1",
      gallery_id: "g1",
      ip_address: "1.1.1.1",
      like: false,
      updated: true,
    });
    expect(repo.update_gallery_like.mock.calls[0][0].like).toBe(false);
  });
});
