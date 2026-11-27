import type { MongoDocument } from "@/Repositories/BaseRepository";

export type DeviceSlice = { label: string; count: number };
export type VisitCounts = { visitor_total_count: number; bot_total_count: number };

export interface IVisitRepository {
  get_paginated_documents(
    page: number,
    per_page: number,
    order: unknown,
    search?: string,
  ): Promise<[MongoDocument[], number]>;
  delete_system_info_by_id(object_id: unknown): Promise<void>;
  count_visits(where_condition?: MongoDocument | null): Promise<VisitCounts>;
  delete_all_visitors(): Promise<MongoDocument>;
  get_visit_type_counts(): Promise<VisitCounts>;
  find_all_image_captures(): Promise<unknown[]>;
  get_device_breakdown(max_slices?: number): Promise<DeviceSlice[]>;
}
