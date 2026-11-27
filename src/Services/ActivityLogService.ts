import { ActivityLog } from "@/Models/ActivityLog";
import type {
  DeleteResult,
  IActivityLogRepository,
} from "@/Repositories/Interfaces/IActivityLogRepository";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export class ActivityLogService {
  readonly repository: IActivityLogRepository;

  constructor(repository: IActivityLogRepository) {
    this.repository = repository;
  }

  async log_admin_activity(entry: MongoDocument): Promise<{ insertedId: unknown }> {
    return this.repository.insert(ActivityLog.from_dict(entry).to_dict());
  }

  async delete_by_ids(record_ids: string[]): Promise<DeleteResult> {
    return this.repository.delete_by_ids(record_ids);
  }

  async delete_all(): Promise<DeleteResult> {
    return this.repository.delete_all();
  }

  async get_paginated(
    page = 1,
    per_page = 10,
    order: unknown = null,
    search = "",
  ): Promise<[MongoDocument[], number]> {
    return this.repository.get_paginated(page, per_page, order, search);
  }

  async find_recent(limit = 50): Promise<MongoDocument[]> {
    return this.repository.find_recent(limit);
  }
}
