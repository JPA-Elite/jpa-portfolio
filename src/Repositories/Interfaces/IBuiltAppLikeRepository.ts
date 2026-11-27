import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { BuiltAppLike } from "@/Models/BuiltAppLike";

export interface IBuiltAppLikeRepository {
  get_likes_count(app_id: string, is_like?: boolean): Promise<number>;
  get_dislikes_count(app_id: string): Promise<number>;
  get_user_vote(app_id: string, ip_address: string): Promise<MongoDocument | null>;
  add_vote(vote: BuiltAppLike): Promise<string>;
  update_vote(vote: BuiltAppLike): Promise<boolean>;
  delete_vote(app_id: string, ip_address: string): Promise<boolean>;
}
