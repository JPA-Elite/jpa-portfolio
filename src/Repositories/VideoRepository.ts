import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IVideoRepository } from "@/Repositories/Interfaces/IVideoRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { Video } from "@/Models/Video";
import { stringId } from "@/utils/mongo";

export class VideoRepository extends BaseRepository implements IVideoRepository {
  constructor() {
    super(MongoCollections.VIDEO);
  }

  async get_video_by_id(video_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(video_id) });
  }

  async get_paginated_video_list(
    page: number,
    per_page: number,
    order: unknown,
  ): Promise<[MongoDocument[], number]> {
    const sort_order = order === SortOrder.DESC ? -1 : 1;
    const data = await this.find(
      {},
      undefined,
      [["_id", sort_order]],
      (page - 1) * per_page,
      per_page,
    );
    const total_data = await this.count_documents({});
    return [data, total_data];
  }

  async add_video(video: Video): Promise<string> {
    const result = await this.insert_one(video.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_video(video_id: string, video: Video): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(video_id) },
      { $set: video.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_video(video_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(video_id) });
    return result.deletedCount > 0;
  }

  async search_video_paginated(
    search_query = "",
    tags: string | string[] | null = null,
    locale = "en",
    page = 1,
    per_page = 10,
    order: unknown = SortOrder.DESC,
  ): Promise<[MongoDocument[], number]> {
    const query: MongoDocument = {};

    if (tags) {
      let tag_list: string[];
      if (typeof tags === "string") {
        tag_list = tags.split(".");
      } else if (Array.isArray(tags)) {
        tag_list = tags;
      } else {
        tag_list = [String(tags)];
      }
      query.tags = { $in: tag_list };
    }

    if (search_query) {
      query.$or = [
        { [`title.${locale}`]: { $regex: search_query, $options: "i" } },
        { [`description.${locale}`]: { $regex: search_query, $options: "i" } },
      ];
    }

    const sort_order = order === SortOrder.DESC ? -1 : 1;
    const total_data = await this.count_documents(query);
    const data = await this.find(
      query,
      undefined,
      [["_id", sort_order]],
      (page - 1) * per_page,
      per_page,
    );

    return [data, total_data];
  }

  async get_all_tags(limit = 50): Promise<unknown[]> {
    const pipeline = [
      { $unwind: "$tags" },
      { $group: { _id: "$tags" } },
      { $sample: { size: limit } },
    ];
    const results = await this.aggregate(pipeline);
    return results.map((row) => row._id);
  }
}
