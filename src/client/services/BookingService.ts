import { BookingRepository } from "../repositories/BookingRepository.js";
import type { IBookingRepository } from "../interfaces/IBookingRepository.js";

export class BookingService {
    private repository: IBookingRepository;

    constructor() {
        this.repository = new BookingRepository();
    }

    async send(payload: Record<string, unknown>): Promise<{ status?: number; data?: unknown }> {
        try {
            return await this.repository.send(payload);
        } catch (error) {
            console.error("BookingService Error:", error);
            throw error;
        }
    }
}
