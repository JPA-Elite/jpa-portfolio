import type { IBuiltAppLikeRepository } from "@/Repositories/Interfaces/IBuiltAppLikeRepository";
import { BuiltAppLike } from "@/Models/BuiltAppLike";

export type VoteOutcome = { action: "added" | "switched" | "removed"; is_like: boolean };

export class BuiltAppLikeService {
  readonly repository: IBuiltAppLikeRepository;

  constructor(repository: IBuiltAppLikeRepository) {
    this.repository = repository;
  }

  async get_likes_count(app_id: string): Promise<number> {
    return this.repository.get_likes_count(app_id, true);
  }

  async get_dislikes_count(app_id: string): Promise<number> {
    return this.repository.get_likes_count(app_id, false);
  }

  async get_user_vote(app_id: string, ip_address: string): Promise<unknown> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;
    return this.repository.get_user_vote(app_id, normalized);
  }

  async toggle_vote(app_id: string, ip_address: string, is_like: boolean): Promise<VoteOutcome> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const existing = await this.repository.get_user_vote(app_id, normalized);

    if (existing) {
      const vote = BuiltAppLike.from_dict(existing);
      if (vote.is_like === is_like) {
        await this.repository.delete_vote(app_id, normalized);
        return { action: "removed", is_like };
      }
      vote.is_like = is_like;
      await this.repository.update_vote(vote);
      return { action: "switched", is_like };
    }

    const new_vote = new BuiltAppLike({ app_id, ip_address: normalized, is_like });
    await this.repository.add_vote(new_vote);
    return { action: "added", is_like };
  }
}
