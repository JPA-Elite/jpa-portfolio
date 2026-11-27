import type { IBookingRequestRepository } from "@/Repositories/Interfaces/IBookingRequestRepository";
import { BookingRequest } from "@/Models/BookingRequest";
import { formatDateTimePH, toPhilippines } from "@/utils/datetime";

export type BookingRequestWithDisplay = BookingRequest & { _display_created: string };

export class BookingRequestService {
  readonly repository: IBookingRequestRepository;

  constructor(repository: IBookingRequestRepository) {
    this.repository = repository;
  }

  async get_paginated_list(
    page: number,
    per_page: number,
    order: unknown,
    search_query = "",
  ): Promise<[BookingRequestWithDisplay[], number]> {
    const [data, total] = await this.repository.get_paginated_list(
      page,
      per_page,
      order,
      search_query,
    );

    const items: BookingRequestWithDisplay[] = data.map((doc) => {
      const item = BookingRequest.from_dict(doc) as BookingRequestWithDisplay;
      const created = item.created_at ? toPhilippines(item.created_at) : null;
      item._display_created = created ? formatDateTimePH(created) : "";
      return item;
    });

    return [items, total];
  }

  async get_by_id(booking_id: string): Promise<BookingRequest | null> {
    const doc = await this.repository.find_by_id(booking_id);
    if (!doc) {
      return null;
    }
    return BookingRequest.from_dict(doc);
  }

  async delete_booking(booking_id: string): Promise<boolean> {
    const existing = await this.get_by_id(booking_id);
    if (!existing) {
      return false;
    }
    return this.repository.delete_booking(booking_id);
  }

  async delete_all_booking_requests(): Promise<Record<string, unknown>> {
    try {
      const result = await this.repository.delete_all();
      const deleted = Number(result.deletedCount ?? 0);
      return {
        status: "success",
        message: `Deleted ${deleted} booking request(s).`,
        deleted_count: deleted,
      };
    } catch (error) {
      return { status: "error", message: String(error) };
    }
  }
}
