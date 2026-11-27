import type { MongoDocument } from "@/Repositories/BaseRepository";
import type { BuiltApp } from "@/Models/BuiltApp";

export interface IBuiltAppRepository {
  get_built_app_by_id(app_id: string): Promise<MongoDocument | null>;
  get_paginated_built_apps(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
    platform_filter?: string,
    is_active_filter?: boolean | null,
  ): Promise<[MongoDocument[], number]>;
  get_active_built_apps(): Promise<MongoDocument[]>;
  find_active_built_app_by_slug(slug: string): Promise<MongoDocument | null>;
  find_by_slug_like(base_slug: string): Promise<MongoDocument[]>;
  count_built_apps(): Promise<number>;
  add_built_app(built_app: BuiltApp): Promise<string>;
  add_many_built_apps(built_apps: BuiltApp[]): Promise<string[]>;
  update_built_app(app_id: string, built_app: BuiltApp): Promise<boolean>;
  delete_built_app(app_id: string): Promise<boolean>;
}
