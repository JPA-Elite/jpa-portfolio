import { IBookingRepository } from "../interfaces/IBookingRepository.js";

export class BookingRepository implements IBookingRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/booking") {
        this.baseUrl = baseUrl;
    }

    async send(payload: Record<string, unknown>): Promise<{ status?: number; data?: unknown }> {
        const response = await fetch(`${this.baseUrl}/send`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        let data: unknown = null;
        try {
            data = await response.json();
        } catch (error) {
            data = null;
        }

        return { status: response.status, data };
    }
}
