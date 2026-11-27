import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { MusicLike } from "@/Models/MusicLike";

export interface IMusicLikeRepository {
  get_likes_count(music_id: string, is_like?: boolean): Promise<number>;
  get_dislikes_count(music_id: string): Promise<number>;
  get_likes_counts_by_ids(music_ids: string[], is_like?: boolean): Promise<Record<string, number>>;
  get_user_vote(music_id: string, ip_address: string): Promise<MongoDocument | null>;
  add_vote(vote: MusicLike): Promise<string>;
  update_vote(vote: MusicLike): Promise<boolean>;
  delete_vote(music_id: string, ip_address: string): Promise<boolean>;
}
