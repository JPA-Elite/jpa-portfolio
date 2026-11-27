import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IKeyProjectRepository } from "@/Repositories/Interfaces/IKeyProjectRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { KeyProject } from "@/Models/KeyProject";
import { escapeRegex } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class KeyProjectRepository extends BaseRepository implements IKeyProjectRepository {
  constructor() {
    super(MongoCollections.KEY_PROJECTS);
  }

  async get_key_project_by_id(project_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(project_id) });
  }

  async get_paginated_key_projects(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
    status_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[MongoDocument[], number]> {
    const sort_direction = order === SortOrder.DESC ? -1 : 1;
    const query_conditions: MongoDocument[] = [];

    if (search_query) {
      const escaped = escapeRegex(search_query.trim());
      query_conditions.push({
        $or: [
          { "title.en": { $regex: escaped, $options: "i" } },
          { "title.ceb": { $regex: escaped, $options: "i" } },
          { "title.fr": { $regex: escaped, $options: "i" } },
          { "title.fil_PH": { $regex: escaped, $options: "i" } },
          { "description.en": { $regex: escaped, $options: "i" } },
          { "description.ceb": { $regex: escaped, $options: "i" } },
          { "description.fr": { $regex: escaped, $options: "i" } },
          { "description.fil_PH": { $regex: escaped, $options: "i" } },
          { stack: { $regex: escaped, $options: "i" } },
          { status: { $regex: escaped, $options: "i" } },
          { demo_url: { $regex: escaped, $options: "i" } },
          { repo_url: { $regex: escaped, $options: "i" } },
        ],
      });
    }

    const normalized_status = String(status_filter ?? "").trim().toLowerCase();
    if (["shipped", "building", "planned"].includes(normalized_status)) {
      query_conditions.push({ status: normalized_status });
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

  async get_active_key_projects(): Promise<MongoDocument[]> {
    return this.find({ is_active: { $ne: false } }, undefined, [
      ["sort_order", 1],
      ["_id", -1],
    ]);
  }

  async count_key_projects(): Promise<number> {
    return this.count_documents({});
  }

  async add_key_project(key_project: KeyProject): Promise<string> {
    const result = await this.insert_one(key_project.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async add_many_key_projects(key_projects: KeyProject[]): Promise<string[]> {
    if (!key_projects.length) {
      return [];
    }
    const result = await this.insert_many(key_projects.map((project) => project.to_dict()));
    return Object.values(result.insertedIds).map((id) => stringId(id) ?? "");
  }

  async update_key_project(project_id: string, key_project: KeyProject): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(project_id) },
      { $set: key_project.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_key_project(project_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(project_id) });
    return result.deletedCount > 0;
  }
}
