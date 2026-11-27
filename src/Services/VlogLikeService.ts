import type { IVlogLikeRepository } from "@/Repositories/Interfaces/IVlogLikeRepository";
import { VlogLike } from "@/Models/VlogLike";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class VlogLikeService {
  readonly repository: IVlogLikeRepository;

  constructor(repository: IVlogLikeRepository) {
    this.repository = repository;
  }

  async get_vlog_likes_count_by_id(vlog_id: string): Promise<number> {
    return this.repository.get_vlog_likes_count_by_id(vlog_id);
  }

  async get_vlog_likes_counts_by_ids(vlog_ids: string[]): Promise<Record<string, number>> {
    return this.repository.get_vlog_likes_counts_by_ids(vlog_ids);
  }

  async get_vlog_liked_states_by_ids_and_ip(
    vlog_ids: string[],
    ip_address: string,
  ): Promise<Record<string, boolean>> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;
    return this.repository.get_vlog_liked_states_by_ids_and_ip(vlog_ids, normalized);
  }

  async get_vlog_likes_by_id_and_ip(
    vlog_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<VlogLike | null> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const result = await this.repository.get_vlog_likes_by_id_and_ip(vlog_id, normalized, fields);
    if (!result) {
      return null;
    }

    return VlogLike.from_dict(result);
  }

  async add_vlog_like(data: MongoDocument): Promise<string> {
    const ip_address = data.ip_address;
    if (ip_address && typeof ip_address === "string" && ip_address.includes(",")) {
      data.ip_address = ip_address.split(",")[0].trim();
    }

    const vlog = VlogLike.from_dict(data);
    return this.repository.add_vlog_like(vlog);
  }

  async toggle_vlog_like(vlog_id: string, ip_address: string): Promise<Record<string, unknown>> {
    const normalized = ip_address && ip_address.includes(",") ? ip_address.split(",")[0].trim() : ip_address;

    const existing_like = await this.repository.get_vlog_likes_by_id_and_ip(vlog_id, normalized);

    if (existing_like) {
      const vlog_like = VlogLike.from_dict(existing_like);
      const new_like_value = !vlog_like.like;
      vlog_like.like = new_like_value;

      const updated = await this.repository.update_vlog_like(vlog_like);
      return {
        _id: vlog_like._id,
        vlog_id: vlog_like.vlog_id,
        ip_address: vlog_like.ip_address,
        like: new_like_value,
        updated,
      };
    }

    const new_like = new VlogLike({ vlog_id, ip_address: normalized, like: true });
    const new_id = await this.repository.add_vlog_like(new_like);
    return {
      _id: new_id,
      vlog_id,
      ip_address: normalized,
      like: true,
      created: true,
    };
  }
}
