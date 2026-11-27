import type { MongoDocument } from "@/Repositories/BaseRepository";

export interface IBookingRequestRepository {
  insert_booking(data: MongoDocument): Promise<{ insertedId: unknown }>;
  find_by_id(booking_id: string): Promise<MongoDocument | null>;
  get_paginated_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query?: string,
  ): Promise<[MongoDocument[], number]>;
  delete_booking(booking_id: string): Promise<boolean>;
  delete_all(): Promise<{ deletedCount: number }>;
  count_by_ip_in_window(ip_address: string, since: number): Promise<number>;
}
