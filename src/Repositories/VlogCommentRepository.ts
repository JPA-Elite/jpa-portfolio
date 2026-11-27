import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IVlogCommentRepository } from "@/Repositories/Interfaces/IVlogCommentRepository";
import { MongoCollections } from "@/constants/db_collections";
import { VlogComment } from "@/Models/VlogComment";
import { stringId } from "@/utils/mongo";

export class VlogCommentRepository extends BaseRepository implements IVlogCommentRepository {
  constructor() {
    super(MongoCollections.VIDEO_COMMENTS);
  }

  async find_comments_by_vlog(vlog_id: string): Promise<MongoDocument[]> {
    return this.find({ vlog_id });
  }

  async find__paginate_comments_by_vlog(
    vlog_id: string,
    page: number,
    limit: number,
  ): Promise<MongoDocument[]> {
    const skip = (page - 1) * limit;
    return this.find({ vlog_id }, undefined, [["created_at", -1]], skip, limit);
  }

  async count_comments_by_vlog(vlog_id: string): Promise<number> {
    return this.count_documents({ vlog_id });
  }

  async count_comments_by_vlog_ids(vlog_ids: string[]): Promise<Record<string, number>> {
    if (!vlog_ids.length) {
      return {};
    }

    const pipeline = [
      { $match: { vlog_id: { $in: vlog_ids } } },
      { $group: { _id: "$vlog_id", count: { $sum: 1 } } },
    ];

    const results = await this.aggregate(pipeline);
    const counts: Record<string, number> = {};
    for (const item of results) {
      counts[String(item._id)] = Number(item.count ?? 0);
    }
    return counts;
  }

  async add_comment(comment: VlogComment): Promise<string> {
    const result = await this.insert_one(comment.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async find_by_id(comment_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(comment_id) });
  }

  async update_comment(comment: MongoDocument): Promise<unknown> {
    return this.update_one(
      { _id: new ObjectId(String(comment._id)) },
      { $set: comment },
    );
  }

  async delete_by_id(comment_id: string): Promise<{ deletedCount: number }> {
    return this.delete_one({ _id: new ObjectId(comment_id) });
  }

  async delete_all_by_content_and_ip(
    content_key: string,
    content_id: string,
    ip_address: string,
  ): Promise<number> {
    const result = await this.delete_many({
      [content_key]: content_id,
      ip_address,
    } as MongoDocument);
    return result.deletedCount;
  }
}
