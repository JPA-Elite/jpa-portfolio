import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IGalleryRepository } from "@/Repositories/Interfaces/IGalleryRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { Gallery } from "@/Models/Gallery";
import { stringId } from "@/utils/mongo";

export class GalleryRepository extends BaseRepository implements IGalleryRepository {
  constructor() {
    super(MongoCollections.GALLERY);
  }

  async get_gallery_by_id(gallery_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(gallery_id) });
  }

  async get_paginated_gallery_list(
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

  async add_gallery(gallery: Gallery): Promise<string> {
    const result = await this.insert_one(gallery.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async update_gallery(gallery_id: string, gallery: Gallery): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(gallery_id) },
      { $set: gallery.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_gallery(gallery_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(gallery_id) });
    return result.deletedCount > 0;
  }

  async search_gallery_paginated(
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
