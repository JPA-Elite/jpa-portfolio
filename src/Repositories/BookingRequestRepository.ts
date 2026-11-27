import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IBookingRequestRepository } from "@/Repositories/Interfaces/IBookingRequestRepository";
import { MongoCollections } from "@/constants/db_collections";
import { SortOrder } from "@/core/configurations";
import { escapeRegex } from "@/utils/text";

export class BookingRequestRepository extends BaseRepository implements IBookingRequestRepository {
  constructor() {
    super(MongoCollections.BOOKING_REQUESTS);
  }

  async insert_booking(data: MongoDocument): Promise<{ insertedId: unknown }> {
    return this.insert_one(data);
  }

  async find_by_id(booking_id: string): Promise<MongoDocument | null> {
    const query: MongoDocument = ObjectId.isValid(booking_id)
      ? { _id: new ObjectId(booking_id) }
      : { _id: booking_id };
    return this.find_one(query);
  }

  async get_paginated_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
  ): Promise<[MongoDocument[], number]> {
    const sort_order = order === SortOrder.DESC ? -1 : 1;
    let query: MongoDocument = {};
    if (search_query) {
      const escaped = escapeRegex(search_query.trim());
      query = {
        $or: [
          { name: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
        ],
      };
    }
    const data = await this.find(
      query,
      undefined,
      [["created_at", sort_order]],
      (page - 1) * per_page,
      per_page,
    );
    const total = await this.count_documents(query);
    return [data, total];
  }

  async delete_booking(booking_id: string): Promise<boolean> {
    const query: MongoDocument = ObjectId.isValid(booking_id)
      ? { _id: new ObjectId(booking_id) }
      : { _id: booking_id };
    const result = await this.delete_one(query);
    return result.deletedCount > 0;
  }

  async delete_all(): Promise<{ deletedCount: number }> {
    return this.delete_many({});
  }

  async count_by_ip_in_window(ip_address: string, since: number): Promise<number> {
    const since_dt = new Date(since * 1000);
    return this.count_documents({
      ip_address,
      created_at: { $gte: since_dt },
    } as MongoDocument);
  }
}
