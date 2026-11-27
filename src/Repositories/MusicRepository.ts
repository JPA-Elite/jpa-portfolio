import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IMusicRepository } from "@/Repositories/Interfaces/IMusicRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { Music } from "@/Models/Music";
import { escapeRegex } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class MusicRepository extends BaseRepository implements IMusicRepository {
  constructor() {
    super(MongoCollections.MUSIC);
  }

  async get_music_by_id(music_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(music_id) });
  }

  async get_music_by_url(music_url: string): Promise<MongoDocument | null> {
    return this.find_one({ url: music_url });
  }

  async get_paginated_music_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
    category = "",
  ): Promise<[MongoDocument[], number]> {
    const sort_order = order === SortOrder.DESC ? -1 : 1;
    let query: MongoDocument = {};

    if (search_query || category) {
      const conditions: MongoDocument[] = [];

      if (search_query) {
        const escaped = escapeRegex(search_query.trim());
        conditions.push({
          $or: [
            { title: { $regex: escaped, $options: "i" } },
            { artist: { $regex: escaped, $options: "i" } },
          ],
        });
      }

      if (category && category !== "All") {
        conditions.push({ category });
      }

      if (conditions.length) {
        query = conditions.length > 1 ? { $and: conditions } : conditions[0];
      }
    }

    const data = await this.find(
      query,
      undefined,
      [["_id", sort_order]],
      (page - 1) * per_page,
      per_page,
    );

    const total_data = await this.count_documents(query);

    return [data, total_data];
  }

  async get_all_categories(): Promise<unknown[]> {
    return (await this.getCollection()).distinct("category");
  }

  async get_category_counts(): Promise<Record<string, number>> {
    const pipeline = [
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ];
    const result = await this.aggregate(pipeline);
    const counts: Record<string, number> = {};
    for (const item of result) {
      counts[String(item._id)] = Number(item.count);
    }
    return counts;
  }

  async add_music(music: Music): Promise<string> {
    const result = await this.insert_one(music.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_music(music_id: string, music: Music): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(music_id) },
      { $set: music.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_music(music_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(music_id) });
    return result.deletedCount > 0;
  }

  async get_total_music_count(): Promise<number> {
    return this.count_documents({});
  }
}
