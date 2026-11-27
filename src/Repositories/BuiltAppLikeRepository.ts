import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IBuiltAppLikeRepository } from "@/Repositories/Interfaces/IBuiltAppLikeRepository";
import { MongoCollections } from "@/constants/db_collections";
import { BuiltAppLike } from "@/Models/BuiltAppLike";
import { ipBoundaryRegex, splitIpList } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class BuiltAppLikeRepository extends BaseRepository implements IBuiltAppLikeRepository {
  constructor() {
    super(MongoCollections.BUILT_APP_LIKES);
  }

  async get_likes_count(app_id: string, is_like = true): Promise<number> {
    return this.count_documents({ app_id, is_like } as MongoDocument);
  }

  async get_dislikes_count(app_id: string): Promise<number> {
    return this.get_likes_count(app_id, false);
  }

  async get_user_vote(app_id: string, ip_address: string): Promise<MongoDocument | null> {
    if (!ip_address) {
      return null;
    }

    const input_ips = splitIpList(ip_address);
    if (!input_ips.length) {
      return null;
    }

    const regex_conditions = input_ips.map((ip) => ({
      app_id,
      ip_address: { $regex: ipBoundaryRegex(ip), $options: "i" },
    }));

    return this.find_one({ $or: regex_conditions } as MongoDocument);
  }

  async add_vote(vote: BuiltAppLike): Promise<string> {
    const result = await this.insert_one(vote.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_vote(vote: BuiltAppLike): Promise<boolean> {
    const result = await this.update_one(
      { app_id: vote.app_id, ip_address: vote.ip_address },
      { $set: { is_like: vote.is_like } },
    );
    return result.modifiedCount > 0;
  }

  async delete_vote(app_id: string, ip_address: string): Promise<boolean> {
    const result = await this.delete_one({ app_id, ip_address } as MongoDocument);
    return result.deletedCount > 0;
  }
}
