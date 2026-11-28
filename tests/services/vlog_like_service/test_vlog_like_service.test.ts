import { beforeEach, describe, expect, it, vi } from "vitest";

import { VlogLikeService } from "@/Services/VlogLikeService";
import { VlogLike } from "@/Models/VlogLike";

function repository() {
  return {
    get_vlog_likes_count_by_id: vi.fn(),
    get_vlog_likes_counts_by_ids: vi.fn(),
    get_vlog_liked_states_by_ids_and_ip: vi.fn(),
    get_vlog_likes_by_id_and_ip: vi.fn(),
    add_vlog_like: vi.fn(),
    update_vlog_like: vi.fn(),
  };
}

describe("VlogLikeService", () => {
  let repo: ReturnType<typeof repository>;
  let service: VlogLikeService;

  beforeEach(() => {
    repo = repository();
    service = new VlogLikeService(repo as any);
  });

  it("delegates counts and normalizes the ip for batch states", async () => {
    repo.get_vlog_likes_count_by_id.mockResolvedValue(6);
    repo.get_vlog_likes_counts_by_ids.mockResolvedValue({ v1: 2 });
    repo.get_vlog_liked_states_by_ids_and_ip.mockResolvedValue({ v1: true });

    expect(await service.get_vlog_likes_count_by_id("v1")).toBe(6);
    expect(await service.get_vlog_likes_counts_by_ids(["v1"])).toEqual({ v1: 2 });
    expect(await service.get_vlog_liked_states_by_ids_and_ip(["v1"], "1.1.1.1, 2.2.2.2")).toEqual({
      v1: true,
    });
    expect(repo.get_vlog_liked_states_by_ids_and_ip).toHaveBeenCalledWith(["v1"], "1.1.1.1");
  });

  it("maps a stored like", async () => {
    repo.get_vlog_likes_by_id_and_ip.mockResolvedValue({ vlog_id: "v1", like: true });

    const like = await service.get_vlog_likes_by_id_and_ip("v1", "1.1.1.1");

    expect(like).toBeInstanceOf(VlogLike);
    expect(like?.like).toBe(true);
  });

  it("returns null without a stored like", async () => {
    repo.get_vlog_likes_by_id_and_ip.mockResolvedValue(null);

    expect(await service.get_vlog_likes_by_id_and_ip("v1", "1.1.1.1")).toBeNull();
  });

  it("creates a like on the first toggle", async () => {
    repo.get_vlog_likes_by_id_and_ip.mockResolvedValue(null);
    repo.add_vlog_like.mockResolvedValue("like-1");

    const outcome = await service.toggle_vlog_like("v1", "1.1.1.1, 2.2.2.2");

    expect(outcome).toEqual({
      _id: "like-1",
      vlog_id: "v1",
      ip_address: "1.1.1.1",
      like: true,
      created: true,
    });
  });

  it("flips an existing like", async () => {
    repo.get_vlog_likes_by_id_and_ip.mockResolvedValue({
      _id: "like-1",
      vlog_id: "v1",
      ip_address: "1.1.1.1",
      like: false,
    });
    repo.update_vlog_like.mockResolvedValue(true);

    const outcome = await service.toggle_vlog_like("v1", "1.1.1.1");

    expect(outcome.like).toBe(true);
    expect(outcome.updated).toBe(true);
  });
});
