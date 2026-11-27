import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { VlogLike } from "@/Models/VlogLike";

export interface IVlogLikeRepository {
  get_vlog_likes_count_by_id(vlog_id: string): Promise<number>;
  get_vlog_likes_counts_by_ids(vlog_ids: string[]): Promise<Record<string, number>>;
  get_vlog_liked_states_by_ids_and_ip(
    vlog_ids: string[],
    ip_address: string,
  ): Promise<Record<string, boolean>>;
  get_vlog_likes_by_id_and_ip(
    vlog_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<MongoDocument | null>;
  add_vlog_like(vlog_like: VlogLike): Promise<string>;
  update_vlog_like(vlog_like: VlogLike): Promise<boolean>;
}
