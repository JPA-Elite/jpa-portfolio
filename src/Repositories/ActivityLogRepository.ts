import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { DeleteResult, IActivityLogRepository } from "@/Repositories/Interfaces/IActivityLogRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { escapeRegex } from "@/utils/text";
import { stringId } from "@/utils/mongo";

export class ActivityLogRepository extends BaseRepository implements IActivityLogRepository {
  constructor() {
    super(MongoCollections.ACTIVITY_LOGS);
  }

  async insert(entry: MongoDocument): Promise<{ insertedId: unknown }> {
    return this.insert_one(entry);
  }

  async delete_by_ids(record_ids: string[]): Promise<DeleteResult> {
    if (!record_ids || record_ids.length === 0) {
      const result = await this.delete_many({});
      return { status: "success", deleted_count: result.deletedCount };
    }

    const object_ids: ObjectId[] = [];
    for (const rid of record_ids) {
      const candidate = String(rid);
      if (ObjectId.isValid(candidate)) {
        object_ids.push(new ObjectId(candidate));
      }
    }

    if (!object_ids.length) {
      return { status: "error", message: "Invalid record IDs." };
    }

    const result = await this.delete_many({ _id: { $in: object_ids } } as MongoDocument);
    if (!result.deletedCount) {
      return { status: "error", message: "Activity record not found." };
    }
    return { status: "success", deleted_count: result.deletedCount };
  }

  async delete_all(): Promise<DeleteResult> {
    const result = await this.delete_many({});
    return { status: "success", deleted_count: result.deletedCount };
  }

  async count_by_query(query: MongoDocument): Promise<number> {
    return this.count_documents(query || {});
  }

  async find_recent(limit = 50): Promise<MongoDocument[]> {
    const docs = await this.find({}, {}, [["_id", -1]], 0, Math.trunc(limit));
    return docs.map((doc) => ({ ...doc, _id: stringId(doc._id) }));
  }

  _build_search_query(search = ""): MongoDocument {
    const needle = String(search ?? "").trim();
    if (!needle) {
      return {};
    }
    const pattern = escapeRegex(needle);
    return {
      $or: [
        { method: { $regex: pattern, $options: "i" } },
        { path: { $regex: pattern, $options: "i" } },
        { user_id: { $regex: pattern, $options: "i" } },
        { remote_addr: { $regex: pattern, $options: "i" } },
        { timestamp: { $regex: pattern, $options: "i" } },
      ],
    };
  }

  async get_paginated(
    page = 1,
    per_page = 10,
    order: unknown = null,
    search = "",
  ): Promise<[MongoDocument[], number]> {
    let safePage = Number.parseInt(String(page), 10);
    if (Number.isNaN(safePage) || safePage < 1) {
      safePage = 1;
    }
    let safePerPage = Number.parseInt(String(per_page), 10);
    if (Number.isNaN(safePerPage)) {
      safePerPage = 10;
    }
    safePerPage = Math.max(1, Math.min(safePerPage, 100));

    const query = this._build_search_query(search);
    const total = await this.count_documents(query);
    if (!total) {
      return [[], 0];
    }

    const sort_direction = order === SortOrder.DESC ? -1 : 1;
    const skip = (safePage - 1) * safePerPage;
    const projection = {
      method: 1,
      path: 1,
      status_code: 1,
      user_id: 1,
      user: 1,
      timestamp: 1,
      body: 1,
      remote_addr: 1,
    };

    const docs = await this.find(query, projection, [["_id", sort_direction]], skip, safePerPage);
    return [docs.map((doc) => ({ ...doc, _id: stringId(doc._id) })), total];
  }
}
