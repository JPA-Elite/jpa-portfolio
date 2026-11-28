import { beforeEach, describe, expect, it, vi } from "vitest";

import { GalleryCommentService } from "@/Services/GalleryCommentService";
import { GalleryComment } from "@/Models/GalleryComment";
import { DEFAULT_AVATAR_URL } from "@/constants/avatars";

function repository() {
  return {
    count_comments_by_gallery: vi.fn(),
    find__paginate_comments_by_gallery: vi.fn(),
    add_comment: vi.fn(),
    find_by_id: vi.fn(),
    update_comment: vi.fn(),
    delete_by_id: vi.fn(),
    delete_all_by_content_and_ip: vi.fn(),
  };
}

function display_name_service() {
  return {
    get_display_name: vi.fn(),
    get_profile: vi.fn(),
    get_profiles_map: vi.fn(),
  };
}

describe("GalleryCommentService", () => {
  let repo: ReturnType<typeof repository>;
  let service: GalleryCommentService;

  beforeEach(() => {
    repo = repository();
    service = new GalleryCommentService(repo as any);
  });

  it("maps comments with derived author names and like state", async () => {
    repo.find__paginate_comments_by_gallery.mockResolvedValue([
      { gallery_id: "g1", author_name: "user.123", ip_address: "1.1.1.1", liked_ips: ["1.1.1.1"] },
      { gallery_id: "g1", author_name: "guest", ip_address: "2.2.2.2", liked_ips: [] },
    ]);
    repo.count_comments_by_gallery.mockResolvedValue(2);

    const [comments, total] = await service.get_comments("g1", "1.1.1.1, 9.9.9.9", 2, 5);

    expect(repo.find__paginate_comments_by_gallery).toHaveBeenCalledWith("g1", 2, 5);
    expect(comments[0]).toMatchObject({
      author_name: "userabc",
      avatar_url: DEFAULT_AVATAR_URL,
      is_own: true,
      is_liked: true,
    });
    expect(comments[1]).toMatchObject({ author_name: "guest", is_own: false, is_liked: false });
    expect(total).toBe(2);
  });

  it("prefers stored display names and avatars", async () => {
    const names = display_name_service();
    const with_names = new GalleryCommentService(repo as any, names as any);
    repo.find__paginate_comments_by_gallery.mockResolvedValue([
      { gallery_id: "g1", author_name: "user_1", ip_address: "1.1.1.1", liked_ips: [] },
    ]);
    repo.count_comments_by_gallery.mockResolvedValue(1);
    names.get_profiles_map.mockResolvedValue({
      "1.1.1.1": { display_name: "Jane", avatar_url: "https://avatar/one.webp" },
    });

    const [comments] = await with_names.get_comments("g1", "2.2.2.2");

    expect(names.get_profiles_map).toHaveBeenCalledWith(["1.1.1.1"]);
    expect(comments[0]).toMatchObject({
      author_name: "Jane",
      avatar_url: "https://avatar/one.webp",
      is_own: false,
    });
  });

  it("returns default profile values without a display name service", async () => {
    expect(await service.get_display_name("1.1.1.1")).toEqual([null, null]);
    expect(await service.get_profile("1.1.1.1")).toEqual([null, DEFAULT_AVATAR_URL, null]);
  });

  it("delegates to the display name service when present", async () => {
    const names = display_name_service();
    const with_names = new GalleryCommentService(repo as any, names as any);
    names.get_display_name.mockResolvedValue(["Jane", 18]);
    names.get_profile.mockResolvedValue(["Jane", "https://avatar", 17]);

    expect(await with_names.get_display_name("1.1.1.1")).toEqual(["Jane", 18]);
    expect(await with_names.get_profile("1.1.1.1")).toEqual(["Jane", "https://avatar", 17]);
  });

  it("builds a normalized comment on add", async () => {
    repo.add_comment.mockResolvedValue("comment-1");

    const id = await service.add_comment("g1", "1.1.1.1, 2.2.2.2", "Nice");

    const comment = repo.add_comment.mock.calls[0][0];
    expect(comment).toBeInstanceOf(GalleryComment);
    expect(comment.to_dict()).toMatchObject({
      gallery_id: "g1",
      author_name: "user_1.1.1.1",
      text: "Nice",
      ip_address: "1.1.1.1",
      liked_ips: [],
    });
    expect(id).toBe("comment-1");
  });

  it("adds a like for a new visitor", async () => {
    repo.find_by_id.mockResolvedValue({ _id: "c1", ip_address: "2.2.2.2", liked_ips: [] });
    repo.update_comment.mockResolvedValue(undefined);

    expect(await service.toggle_like("c1", "1.1.1.1, 3.3.3.3")).toEqual({
      liked: true,
      like_count: 1,
    });
    expect(repo.update_comment.mock.calls[0][0].liked_ips).toEqual(["1.1.1.1"]);
  });

  it("removes an existing like", async () => {
    repo.find_by_id.mockResolvedValue({
      _id: "c1",
      ip_address: "2.2.2.2",
      liked_ips: ["1.1.1.1", "3.3.3.3"],
    });
    repo.update_comment.mockResolvedValue(undefined);

    expect(await service.toggle_like("c1", "1.1.1.1")).toEqual({ liked: false, like_count: 1 });
  });

  it("returns null when liking a missing comment", async () => {
    repo.find_by_id.mockResolvedValue(null);

    expect(await service.toggle_like("missing", "1.1.1.1")).toBeNull();
    expect(repo.update_comment).not.toHaveBeenCalled();
  });

  it("deletes an own comment", async () => {
    repo.find_by_id.mockResolvedValue({ _id: "c1", ip_address: "1.1.1.1" });
    repo.delete_by_id.mockResolvedValue(true);

    expect(await service.delete_comment("c1", "1.1.1.1, 2.2.2.2")).toBe(true);
    expect(repo.delete_by_id).toHaveBeenCalledWith("c1");
  });

  it("refuses to delete another visitor's comment", async () => {
    repo.find_by_id.mockResolvedValue({ _id: "c1", ip_address: "2.2.2.2" });

    expect(await service.delete_comment("c1", "1.1.1.1")).toBe(false);
    expect(repo.delete_by_id).not.toHaveBeenCalled();
  });

  it("returns null when deleting a missing comment", async () => {
    repo.find_by_id.mockResolvedValue(null);

    expect(await service.delete_comment("missing", "1.1.1.1")).toBeNull();
  });

  it("deletes all comments of a visitor for the gallery", async () => {
    repo.delete_all_by_content_and_ip.mockResolvedValue(4);

    expect(await service.delete_all_comments("g1", "1.1.1.1, 2.2.2.2")).toBe(4);
    expect(repo.delete_all_by_content_and_ip).toHaveBeenCalledWith("gallery_id", "g1", "1.1.1.1");
  });
});
