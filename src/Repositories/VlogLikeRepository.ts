import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IVlogLikeRepository } from "@/Repositories/Interfaces/IVlogLikeRepository";
import { MongoCollections } from "@/constants/db_collections";
import { VlogLike } from "@/Models/VlogLike";
import { ipBoundaryRegex, splitIpList } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class VlogLikeRepository extends BaseRepository implements IVlogLikeRepository {
  constructor() {
    super(MongoCollections.VIDEO_LIKES);
  }

  async get_vlog_likes_count_by_id(vlog_id: string): Promise<number> {
    return this.count_documents({ vlog_id, like: true } as MongoDocument);
  }

  async get_vlog_likes_counts_by_ids(vlog_ids: string[]): Promise<Record<string, number>> {
    if (!vlog_ids.length) {
      return {};
    }

    const pipeline = [
      { $match: { vlog_id: { $in: vlog_ids }, like: true } },
      { $group: { _id: "$vlog_id", count: { $sum: 1 } } },
    ];

    const results = await this.aggregate(pipeline);
    const counts: Record<string, number> = {};
    for (const item of results) {
      counts[String(item._id)] = Number(item.count ?? 0);
    }
    return counts;
  }

  async get_vlog_liked_states_by_ids_and_ip(
    vlog_ids: string[],
    ip_address: string,
  ): Promise<Record<string, boolean>> {
    if (!vlog_ids.length) {
      return {};
    }

    const regex_conditions = this._build_ip_regex_conditions(ip_address, null, vlog_ids);
    if (!regex_conditions.length) {
      return {};
    }

    const pipeline = [
      { $match: { $or: regex_conditions } },
      {
        $group: {
          _id: "$vlog_id",
          is_liked: { $max: { $cond: ["$like", 1, 0] } },
        },
      },
    ];

    const results = await this.aggregate(pipeline);
    const states: Record<string, boolean> = {};
    for (const item of results) {
      states[String(item._id)] = Boolean(item.is_liked);
    }
    return states;
  }

  async get_vlog_likes_by_id_and_ip(
    vlog_id: string,
    ip_address: string,
    fields?: Record<string, unknown> | null,
  ): Promise<MongoDocument | null> {
    const projection = fields ?? undefined;

    const regex_conditions = this._build_ip_regex_conditions(ip_address, vlog_id, null);
    if (!regex_conditions.length) {
      return null;
    }

    return this.find_one({ $or: regex_conditions } as MongoDocument, projection);
  }

  _build_ip_regex_conditions(
    ip_address: string,
    vlog_id: string | null = null,
    vlog_ids: string[] | null = null,
  ): MongoDocument[] {
    if (!ip_address) {
      return [];
    }

    const input_ips = splitIpList(ip_address);
    if (!input_ips.length) {
      return [];
    }

    const conditions: MongoDocument[] = [];
    for (const ip of input_ips) {
      const base_condition: MongoDocument = {
        ip_address: { $regex: ipBoundaryRegex(ip), $options: "i" },
      };

      if (vlog_id !== null) {
        base_condition.vlog_id = vlog_id;
      } else if (vlog_ids !== null) {
        base_condition.vlog_id = { $in: vlog_ids };
      }

      conditions.push(base_condition);
    }

    return conditions;
  }

  async add_vlog_like(vlog_like: VlogLike): Promise<string> {
    const result = await this.insert_one(vlog_like.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_vlog_like(vlog_like: VlogLike): Promise<boolean> {
    const result = await this.update_one(
      { vlog_id: vlog_like.vlog_id, ip_address: vlog_like.ip_address },
      { $set: { like: vlog_like.like } },
    );
    return result.modifiedCount > 0;
  }
}
