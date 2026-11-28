import { beforeEach, describe, expect, it, vi } from "vitest";

import { MusicLikeService } from "@/Services/MusicLikeService";
import { MusicLike } from "@/Models/MusicLike";

function repository() {
  return {
    get_likes_count: vi.fn(),
    get_likes_counts_by_ids: vi.fn(),
    get_user_vote: vi.fn(),
    add_vote: vi.fn(),
    update_vote: vi.fn(),
    delete_vote: vi.fn(),
  };
}

describe("MusicLikeService", () => {
  let repo: ReturnType<typeof repository>;
  let service: MusicLikeService;

  beforeEach(() => {
    repo = repository();
    service = new MusicLikeService(repo as any);
  });

  it("separates like and dislike counts", async () => {
    repo.get_likes_count.mockResolvedValueOnce(5).mockResolvedValueOnce(2);

    expect(await service.get_likes_count("m1")).toBe(5);
    expect(await service.get_dislikes_count("m1")).toBe(2);
    expect(repo.get_likes_count).toHaveBeenNthCalledWith(1, "m1", true);
    expect(repo.get_likes_count).toHaveBeenNthCalledWith(2, "m1", false);
  });

  it("delegates batch counts", async () => {
    repo.get_likes_counts_by_ids.mockResolvedValueOnce({ m1: 3 }).mockResolvedValueOnce({ m1: 1 });

    expect(await service.get_likes_counts_by_ids(["m1"])).toEqual({ m1: 3 });
    expect(await service.get_dislikes_counts_by_ids(["m1"])).toEqual({ m1: 1 });
    expect(repo.get_likes_counts_by_ids).toHaveBeenNthCalledWith(1, ["m1"], true);
    expect(repo.get_likes_counts_by_ids).toHaveBeenNthCalledWith(2, ["m1"], false);
  });

  it("normalizes forwarded ip lists", async () => {
    repo.get_user_vote.mockResolvedValue(null);

    await service.get_user_vote("m1", " 1.1.1.1 , 2.2.2.2");

    expect(repo.get_user_vote).toHaveBeenCalledWith("m1", "1.1.1.1");
  });

  it("adds a new vote", async () => {
    repo.get_user_vote.mockResolvedValue(null);
    repo.add_vote.mockResolvedValue(undefined);

    const outcome = await service.toggle_vote("m1", "1.1.1.1", true);

    expect(outcome).toEqual({ action: "added", is_like: true });
    expect(repo.add_vote.mock.calls[0][0]).toBeInstanceOf(MusicLike);
    expect(repo.add_vote.mock.calls[0][0].is_like).toBe(true);
  });

  it("removes the vote when the same value is submitted", async () => {
    repo.get_user_vote.mockResolvedValue({ music_id: "m1", ip_address: "1.1.1.1", is_like: true });
    repo.delete_vote.mockResolvedValue(true);

    const outcome = await service.toggle_vote("m1", "1.1.1.1", true);

    expect(outcome).toEqual({ action: "removed", is_like: true });
    expect(repo.delete_vote).toHaveBeenCalledWith("m1", "1.1.1.1");
  });

  it("switches the vote when the value differs", async () => {
    repo.get_user_vote.mockResolvedValue({ music_id: "m1", ip_address: "1.1.1.1", is_like: false });
    repo.update_vote.mockResolvedValue(true);

    const outcome = await service.toggle_vote("m1", "1.1.1.1", true);

    expect(outcome).toEqual({ action: "switched", is_like: true });
    expect(repo.update_vote.mock.calls[0][0].is_like).toBe(true);
  });
});
