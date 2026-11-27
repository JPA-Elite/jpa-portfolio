import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IBuiltAppRepository } from "@/Repositories/Interfaces/IBuiltAppRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { BuiltApp } from "@/Models/BuiltApp";
import { escapeRegex } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class BuiltAppRepository extends BaseRepository implements IBuiltAppRepository {
  constructor() {
    super(MongoCollections.BUILT_APPS);
  }

  async get_built_app_by_id(app_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(app_id) });
  }

  async get_paginated_built_apps(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
    platform_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[MongoDocument[], number]> {
    const sort_direction = order === SortOrder.DESC ? -1 : 1;
    const query_conditions: MongoDocument[] = [];

    if (search_query) {
      const escaped = escapeRegex(search_query.trim());
      query_conditions.push({
        $or: [
          { "name.en": { $regex: escaped, $options: "i" } },
          { "name.ceb": { $regex: escaped, $options: "i" } },
          { "name.fr": { $regex: escaped, $options: "i" } },
          { "name.fil_PH": { $regex: escaped, $options: "i" } },
          { "short_description.en": { $regex: escaped, $options: "i" } },
          { slug: { $regex: escaped, $options: "i" } },
          { platform: { $regex: escaped, $options: "i" } },
          { version: { $regex: escaped, $options: "i" } },
          { "technologies.value": { $regex: escaped, $options: "i" } },
          { "technologies.label": { $regex: escaped, $options: "i" } },
        ],
      });
    }

    const normalized_platform = String(platform_filter ?? "").trim().toLowerCase();
    if (normalized_platform === "mobile" || normalized_platform === "desktop") {
      const capitalized =
        normalized_platform.charAt(0).toUpperCase() + normalized_platform.slice(1);
      query_conditions.push({ platform: capitalized });
    }

    if (is_active_filter === true || is_active_filter === false) {
      query_conditions.push({ is_active: is_active_filter });
    }

    let query: MongoDocument;
    if (!query_conditions.length) {
      query = {};
    } else if (query_conditions.length === 1) {
      query = query_conditions[0];
    } else {
      query = { $and: query_conditions };
    }

    const data = await this.find(
      query,
      undefined,
      [
        ["sort_order", 1],
        ["_id", sort_direction],
      ],
      (page - 1) * per_page,
      per_page,
    );
    const total = await this.count_documents(query);
    return [data, total];
  }

  async get_active_built_apps(): Promise<MongoDocument[]> {
    return this.find({ is_active: { $ne: false } }, undefined, [
      ["sort_order", 1],
      ["_id", -1],
    ]);
  }

  async find_active_built_app_by_slug(slug: string): Promise<MongoDocument | null> {
    return this.find_one({
      slug: String(slug ?? "").trim().toLowerCase(),
      is_active: { $ne: false },
    } as MongoDocument);
  }

  async find_by_slug_like(base_slug: string): Promise<MongoDocument[]> {
    return this.find({
      slug: { $regex: `^${escapeRegex(base_slug)}(-\\d+)?$`, $options: "i" },
    } as MongoDocument);
  }

  async count_built_apps(): Promise<number> {
    return this.count_documents({});
  }

  async add_built_app(built_app: BuiltApp): Promise<string> {
    const result = await this.insert_one(built_app.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async add_many_built_apps(built_apps: BuiltApp[]): Promise<string[]> {
    if (!built_apps.length) {
      return [];
    }
    const result = await this.insert_many(built_apps.map((app) => app.to_dict()));
    return Object.values(result.insertedIds).map((id) => stringId(id) ?? "");
  }

  async update_built_app(app_id: string, built_app: BuiltApp): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(app_id) },
      { $set: built_app.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_built_app(app_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(app_id) });
    return result.deletedCount > 0;
  }
}
