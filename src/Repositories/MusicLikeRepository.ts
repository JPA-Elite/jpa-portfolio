import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IMusicLikeRepository } from "@/Repositories/Interfaces/IMusicLikeRepository";
import { MongoCollections } from "@/constants/db_collections";
import { MusicLike } from "@/Models/MusicLike";
import { ipBoundaryRegex, splitIpList } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class MusicLikeRepository extends BaseRepository implements IMusicLikeRepository {
  constructor() {
    super(MongoCollections.MUSIC_LIKES);
  }

  async get_likes_count(music_id: string, is_like = true): Promise<number> {
    return this.count_documents({ music_id, is_like } as MongoDocument);
  }

  async get_dislikes_count(music_id: string): Promise<number> {
    return this.get_likes_count(music_id, false);
  }

  async get_likes_counts_by_ids(
    music_ids: string[],
    is_like = true,
  ): Promise<Record<string, number>> {
    if (!music_ids.length) {
      return {};
    }

    const pipeline = [
      { $match: { music_id: { $in: music_ids }, is_like } },
      { $group: { _id: "$music_id", count: { $sum: 1 } } },
    ];

    const results = await this.aggregate(pipeline);
    const counts: Record<string, number> = {};
    for (const item of results) {
      counts[String(item._id)] = Number(item.count ?? 0);
    }
    return counts;
  }

  async get_user_vote(music_id: string, ip_address: string): Promise<MongoDocument | null> {
    if (!ip_address) {
      return null;
    }

    const input_ips = splitIpList(ip_address);
    if (!input_ips.length) {
      return null;
    }

    const regex_conditions = input_ips.map((ip) => ({
      music_id,
      ip_address: { $regex: ipBoundaryRegex(ip), $options: "i" },
    }));

    return this.find_one({ $or: regex_conditions } as MongoDocument);
  }

  async add_vote(vote: MusicLike): Promise<string> {
    const result = await this.insert_one(vote.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_vote(vote: MusicLike): Promise<boolean> {
    const result = await this.update_one(
      { music_id: vote.music_id, ip_address: vote.ip_address },
      { $set: { is_like: vote.is_like } },
    );
    return result.modifiedCount > 0;
  }

  async delete_vote(music_id: string, ip_address: string): Promise<boolean> {
    const result = await this.delete_one({ music_id, ip_address } as MongoDocument);
    return result.deletedCount > 0;
  }
}
