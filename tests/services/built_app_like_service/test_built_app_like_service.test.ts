import { beforeEach, describe, expect, it, vi } from "vitest";

import { BuiltAppLikeService } from "@/Services/BuiltAppLikeService";
import { BuiltAppLike } from "@/Models/BuiltAppLike";

function repository() {
  return {
    get_likes_count: vi.fn(),
    get_user_vote: vi.fn(),
    add_vote: vi.fn(),
    update_vote: vi.fn(),
    delete_vote: vi.fn(),
  };
}

describe("BuiltAppLikeService", () => {
  let repo: ReturnType<typeof repository>;
  let service: BuiltAppLikeService;

  beforeEach(() => {
    repo = repository();
    service = new BuiltAppLikeService(repo as any);
  });

  it("separates like and dislike counts", async () => {
    repo.get_likes_count.mockResolvedValueOnce(7).mockResolvedValueOnce(1);

    expect(await service.get_likes_count("a1")).toBe(7);
    expect(await service.get_dislikes_count("a1")).toBe(1);
    expect(repo.get_likes_count).toHaveBeenNthCalledWith(1, "a1", true);
    expect(repo.get_likes_count).toHaveBeenNthCalledWith(2, "a1", false);
  });

  it("normalizes the ip for the visitor vote", async () => {
    repo.get_user_vote.mockResolvedValue({ is_like: true });

    expect(await service.get_user_vote("a1", "1.1.1.1, 2.2.2.2")).toEqual({ is_like: true });
    expect(repo.get_user_vote).toHaveBeenCalledWith("a1", "1.1.1.1");
  });

  it("adds a new vote", async () => {
    repo.get_user_vote.mockResolvedValue(null);
    repo.add_vote.mockResolvedValue(undefined);

    const outcome = await service.toggle_vote("a1", "1.1.1.1", false);

    expect(outcome).toEqual({ action: "added", is_like: false });
    expect(repo.add_vote.mock.calls[0][0]).toBeInstanceOf(BuiltAppLike);
  });

  it("removes the vote when the same value is submitted", async () => {
    repo.get_user_vote.mockResolvedValue({ app_id: "a1", ip_address: "1.1.1.1", is_like: true });
    repo.delete_vote.mockResolvedValue(true);

    expect(await service.toggle_vote("a1", "1.1.1.1", true)).toEqual({
      action: "removed",
      is_like: true,
    });
    expect(repo.delete_vote).toHaveBeenCalledWith("a1", "1.1.1.1");
  });

  it("switches the vote", async () => {
    repo.get_user_vote.mockResolvedValue({ app_id: "a1", ip_address: "1.1.1.1", is_like: true });
    repo.update_vote.mockResolvedValue(true);

    expect(await service.toggle_vote("a1", "1.1.1.1", false)).toEqual({
      action: "switched",
      is_like: false,
    });
    expect(repo.update_vote.mock.calls[0][0].is_like).toBe(false);
  });
});
