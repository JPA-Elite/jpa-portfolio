import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { CompanyRoadmap } from "@/Models/CompanyRoadmap";

export interface ICompanyRoadmapRepository {
  get_company_roadmap_by_id(roadmap_id: string): Promise<MongoDocument | null>;
  get_paginated_company_roadmaps(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
    employment_type_filter?: string,
    is_active_filter?: boolean | null,
  ): Promise<[MongoDocument[], number]>;
  get_active_company_roadmaps(): Promise<MongoDocument[]>;
  count_company_roadmaps(): Promise<number>;
  add_company_roadmap(roadmap: CompanyRoadmap): Promise<string>;
  add_many_company_roadmaps(roadmaps: CompanyRoadmap[]): Promise<string[]>;
  update_company_roadmap(roadmap_id: string, roadmap: CompanyRoadmap): Promise<boolean>;
  delete_company_roadmap(roadmap_id: string): Promise<boolean>;
}
