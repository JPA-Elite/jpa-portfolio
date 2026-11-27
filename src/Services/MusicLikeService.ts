import type { IMusicLikeRepository } from "@/Repositories/Interfaces/IMusicLikeRepository";
import { MusicLike } from "@/Models/MusicLike";

export type VoteOutcome = { action: "added" | "switched" | "removed"; is_like: boolean };

export class MusicLikeService {
  readonly repository: IMusicLikeRepository;

  constructor(repository: IMusicLikeRepository) {
    this.repository = repository;
  }

  async get_likes_count(music_id: string): Promise<number> {
    return this.repository.get_likes_count(music_id, true);
  }

  async get_dislikes_count(music_id: string): Promise<number> {
    return this.repository.get_likes_count(music_id, false);
  }

  async get_likes_counts_by_ids(music_ids: string[]): Promise<Record<string, number>> {
    return this.repository.get_likes_counts_by_ids(music_ids, true);
  }

  async get_dislikes_counts_by_ids(music_ids: string[]): Promise<Record<string, number>> {
    return this.repository.get_likes_counts_by_ids(music_ids, false);
  }

  async get_user_vote(music_id: string, ip_address: string): Promise<unknown> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;
    return this.repository.get_user_vote(music_id, normalized);
  }

  async toggle_vote(music_id: string, ip_address: string, is_like: boolean): Promise<VoteOutcome> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const existing = await this.repository.get_user_vote(music_id, normalized);

    if (existing) {
      const vote = MusicLike.from_dict(existing);
      if (vote.is_like === is_like) {
        await this.repository.delete_vote(music_id, normalized);
        return { action: "removed", is_like };
      }
      vote.is_like = is_like;
      await this.repository.update_vote(vote);
      return { action: "switched", is_like };
    }

    const new_vote = new MusicLike({ music_id, ip_address: normalized, is_like });
    await this.repository.add_vote(new_vote);
    return { action: "added", is_like };
  }
}
