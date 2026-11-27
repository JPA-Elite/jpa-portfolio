import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { ICompanyRoadmapRepository } from "@/Repositories/Interfaces/ICompanyRoadmapRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { CompanyRoadmap } from "@/Models/CompanyRoadmap";
import { escapeRegex } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class CompanyRoadmapRepository
  extends BaseRepository
  implements ICompanyRoadmapRepository
{
  constructor() {
    super(MongoCollections.COMPANY_ROADMAPS);
  }

  async get_company_roadmap_by_id(roadmap_id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(roadmap_id) });
  }

  async get_paginated_company_roadmaps(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
    employment_type_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[MongoDocument[], number]> {
    const sort_direction = order === SortOrder.DESC ? -1 : 1;
    const query_conditions: MongoDocument[] = [];

    if (search_query) {
      const escaped = escapeRegex(search_query.trim());
      query_conditions.push({
        $or: [
          { company_name: { $regex: escaped, $options: "i" } },
          { role_title: { $regex: escaped, $options: "i" } },
          { period: { $regex: escaped, $options: "i" } },
          { employment_type: { $regex: escaped, $options: "i" } },
          { location: { $regex: escaped, $options: "i" } },
          { definition: { $regex: escaped, $options: "i" } },
          { summary: { $regex: escaped, $options: "i" } },
          { "role_title_i18n.en": { $regex: escaped, $options: "i" } },
          { "role_title_i18n.ceb": { $regex: escaped, $options: "i" } },
          { "role_title_i18n.fil_PH": { $regex: escaped, $options: "i" } },
          { "definition_i18n.en": { $regex: escaped, $options: "i" } },
          { "definition_i18n.ceb": { $regex: escaped, $options: "i" } },
          { "definition_i18n.fil_PH": { $regex: escaped, $options: "i" } },
          { "summary_i18n.en": { $regex: escaped, $options: "i" } },
          { "summary_i18n.ceb": { $regex: escaped, $options: "i" } },
          { "summary_i18n.fil_PH": { $regex: escaped, $options: "i" } },
        ],
      });
    }

    const normalized_employment_type = String(employment_type_filter ?? "").trim();
    if (normalized_employment_type) {
      query_conditions.push({
        employment_type: {
          $regex: `^${escapeRegex(normalized_employment_type)}$`,
          $options: "i",
        },
      });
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

  async get_active_company_roadmaps(): Promise<MongoDocument[]> {
    return this.find({ is_active: { $ne: false } }, undefined, [
      ["sort_order", 1],
      ["_id", -1],
    ]);
  }

  async count_company_roadmaps(): Promise<number> {
    return this.count_documents({});
  }

  async add_company_roadmap(roadmap: CompanyRoadmap): Promise<string> {
    const result = await this.insert_one(roadmap.to_dict());
    return stringId(result.insertedId) ?? "";
  }

  async add_many_company_roadmaps(roadmaps: CompanyRoadmap[]): Promise<string[]> {
    if (!roadmaps.length) {
      return [];
    }
    const result = await this.insert_many(roadmaps.map((roadmap) => roadmap.to_dict()));
    return Object.values(result.insertedIds).map((id) => stringId(id) ?? "");
  }

  async update_company_roadmap(roadmap_id: string, roadmap: CompanyRoadmap): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(roadmap_id) },
      { $set: roadmap.to_dict() },
    );
    return result.matchedCount > 0;
  }

  async delete_company_roadmap(roadmap_id: string): Promise<boolean> {
    const result = await this.delete_one({ _id: new ObjectId(roadmap_id) });
    return result.deletedCount > 0;
  }
}
