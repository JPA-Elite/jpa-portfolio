import { IAdminLoginAttemptsRepository } from "../interfaces/IAdminLoginAttemptsRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminLoginAttemptsRepository implements IAdminLoginAttemptsRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api") {
        this.baseUrl = baseUrl;
    }

    async fetchClientIp(): Promise<{ ip?: string }> {
        const response = await fetch(`${this.baseUrl}/get-client-ip`);
        if (!response.ok) {
            throw new Error("Failed to fetch client IP");
        }
        return response.json();
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        const { page = 1, perPage = 10, order = "desc", search = "" } = options;
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("per_page", String(perPage));
        if (order) {
            params.set("order", order);
        }
        const normalizedSearch = String(search || "").trim();
        if (normalizedSearch) {
            params.set("search", normalizedSearch);
        }

        const response = await fetch(
            `${this.baseUrl}/login-attempts?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch login attempts");
        }

        return response.json();
    }

    async remove(id: string | number): Promise<Response> {
        return fetch(`${this.baseUrl}/delete-login-attempt/${id}`, {
            method: "DELETE",
        });
    }
}
