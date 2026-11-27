import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { KeyProject } from "@/Models/KeyProject";

export interface IKeyProjectRepository {
  get_key_project_by_id(project_id: string): Promise<MongoDocument | null>;
  get_paginated_key_projects(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
    status_filter?: string,
    is_active_filter?: boolean | null,
  ): Promise<[MongoDocument[], number]>;
  get_active_key_projects(): Promise<MongoDocument[]>;
  count_key_projects(): Promise<number>;
  add_key_project(key_project: KeyProject): Promise<string>;
  add_many_key_projects(key_projects: KeyProject[]): Promise<string[]>;
  update_key_project(project_id: string, key_project: KeyProject): Promise<boolean>;
  delete_key_project(project_id: string): Promise<boolean>;
}
