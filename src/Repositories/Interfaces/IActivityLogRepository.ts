import type { MongoDocument } from "@/Repositories/BaseRepository";

export type DeleteResult = {
  status: string;
  deleted_count?: number;
  message?: string;
};

export interface IActivityLogRepository {
  insert(entry: MongoDocument): Promise<{ insertedId: unknown }>;
  delete_by_ids(record_ids: string[]): Promise<DeleteResult>;
  delete_all(): Promise<DeleteResult>;
  count_by_query(query: MongoDocument): Promise<number>;
  find_recent(limit?: number): Promise<MongoDocument[]>;
  get_paginated(
    page?: number,
    per_page?: number,
    order?: unknown,
    search?: string,
  ): Promise<[MongoDocument[], number]>;
}
