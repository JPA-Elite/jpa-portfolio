import { beforeEach, describe, expect, it, vi } from "vitest";

import { VlogCommentService } from "@/Services/VlogCommentService";
import { VlogComment } from "@/Models/VlogComment";
import { DEFAULT_AVATAR_URL } from "@/constants/avatars";

function repository() {
  return {
    count_comments_by_vlog: vi.fn(),
    count_comments_by_vlog_ids: vi.fn(),
    find__paginate_comments_by_vlog: vi.fn(),
    add_comment: vi.fn(),
    find_by_id: vi.fn(),
    update_comment: vi.fn(),
    delete_by_id: vi.fn(),
    delete_all_by_content_and_ip: vi.fn(),
  };
}

describe("VlogCommentService", () => {
  let repo: ReturnType<typeof repository>;
  let service: VlogCommentService;

  beforeEach(() => {
    repo = repository();
    service = new VlogCommentService(repo as any);
  });

  it("delegates counts", async () => {
    repo.count_comments_by_vlog.mockResolvedValue(3);
    repo.count_comments_by_vlog_ids.mockResolvedValue({ v1: 3 });

    expect(await service.count_comments_by_vlog("v1")).toBe(3);
    expect(await service.count_comments_by_vlog_ids(["v1"])).toEqual({ v1: 3 });
  });

  it("maps comments with derived author names and like state", async () => {
    repo.find__paginate_comments_by_vlog.mockResolvedValue([
      { vlog_id: "v1", author_name: "user.123", ip_address: "1.1.1.1", liked_ips: ["1.1.1.1"] },
      { vlog_id: "v1", author_name: "guest", ip_address: "2.2.2.2", liked_ips: [] },
    ]);
    repo.count_comments_by_vlog.mockResolvedValue(2);

    const [comments, total] = await service.get_comments("v1", "1.1.1.1, 9.9.9.9", 2, 5);

    expect(repo.find__paginate_comments_by_vlog).toHaveBeenCalledWith("v1", 2, 5);
    expect(comments[0]).toMatchObject({
      author_name: "userabc",
      avatar_url: DEFAULT_AVATAR_URL,
      is_own: true,
      is_liked: true,
    });
    expect(comments[1]).toMatchObject({ author_name: "guest", is_own: false, is_liked: false });
    expect(total).toBe(2);
  });

  it("prefers stored profiles", async () => {
    const names = { get_profiles_map: vi.fn(), get_display_name: vi.fn(), get_profile: vi.fn() };
    const with_names = new VlogCommentService(repo as any, names as any);
    repo.find__paginate_comments_by_vlog.mockResolvedValue([
      { vlog_id: "v1", author_name: "user_1", ip_address: "1.1.1.1", liked_ips: [] },
    ]);
    repo.count_comments_by_vlog.mockResolvedValue(1);
    names.get_profiles_map.mockResolvedValue({
      "1.1.1.1": { display_name: "Jane", avatar_url: "https://avatar/one.webp" },
    });

    const [comments] = await with_names.get_comments("v1", null);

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

  it("builds a normalized comment on add", async () => {
    repo.add_comment.mockResolvedValue("comment-1");

    const id = await service.add_comment("v1", "1.1.1.1, 2.2.2.2", "Nice");

    const comment = repo.add_comment.mock.calls[0][0];
    expect(comment).toBeInstanceOf(VlogComment);
    expect(comment.to_dict()).toMatchObject({
      vlog_id: "v1",
      author_name: "user_1.1.1.1",
      ip_address: "1.1.1.1",
      liked_ips: [],
    });
    expect(id).toBe("comment-1");
  });

  it("adds and removes a like", async () => {
    repo.find_by_id.mockResolvedValueOnce({ _id: "c1", ip_address: "2.2.2.2", liked_ips: [] });
    repo.update_comment.mockResolvedValue(undefined);

    expect(await service.toggle_like("c1", "1.1.1.1")).toEqual({ liked: true, like_count: 1 });

    repo.find_by_id.mockResolvedValueOnce({
      _id: "c1",
      ip_address: "2.2.2.2",
      liked_ips: ["1.1.1.1"],
    });
    expect(await service.toggle_like("c1", "1.1.1.1")).toEqual({ liked: false, like_count: 0 });
  });

  it("returns null when liking a missing comment", async () => {
    repo.find_by_id.mockResolvedValue(null);

    expect(await service.toggle_like("missing", "1.1.1.1")).toBeNull();
  });

  it("deletes only own comments", async () => {
    repo.find_by_id.mockResolvedValueOnce({ _id: "c1", ip_address: "1.1.1.1" });
    repo.delete_by_id.mockResolvedValue(true);
    expect(await service.delete_comment("c1", "1.1.1.1")).toBe(true);

    repo.find_by_id.mockResolvedValueOnce({ _id: "c2", ip_address: "2.2.2.2" });
    expect(await service.delete_comment("c2", "1.1.1.1")).toBe(false);

    repo.find_by_id.mockResolvedValueOnce(null);
    expect(await service.delete_comment("c3", "1.1.1.1")).toBeNull();
  });

  it("deletes all comments of a visitor for the vlog", async () => {
    repo.delete_all_by_content_and_ip.mockResolvedValue(5);

    expect(await service.delete_all_comments("v1", "1.1.1.1, 2.2.2.2")).toBe(5);
    expect(repo.delete_all_by_content_and_ip).toHaveBeenCalledWith("vlog_id", "v1", "1.1.1.1");
  });
});
