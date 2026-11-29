import { IAdminBookingRequestsRepository } from "../interfaces/IAdminBookingRequestsRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminBookingRequestsRepository implements IAdminBookingRequestsRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api") {
        this.baseUrl = baseUrl;
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        const { page = 1, perPage = 10, order = "desc", search = "" } = options;
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("per_page", String(perPage));
        if (order) params.set("order", order);
        const normalizedSearch = String(search || "").trim();
        if (normalizedSearch) params.set("search", normalizedSearch);

        const response = await fetch(`${this.baseUrl}/booking-requests?${params.toString()}`);
        if (!response.ok) throw new Error("Failed to fetch booking requests");
        return response.json();
    }

    async remove(id: string | number): Promise<Response> {
        return fetch(`${this.baseUrl}/delete-booking-request/${id}`, { method: "DELETE" });
    }

    async clearAll(): Promise<Response> {
        return fetch(`${this.baseUrl}/clear-all-booking-requests`, { method: "DELETE" });
    }
}
