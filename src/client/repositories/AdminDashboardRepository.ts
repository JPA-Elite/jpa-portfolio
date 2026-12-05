// repositories/AdminDashboardRepository.ts
import { IAdminDashboardRepository, DashboardSummaryParams, PaginatedParams } from "../interfaces/IAdminDashboardRepository.js";

export class AdminDashboardRepository implements IAdminDashboardRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api") {
        this.baseUrl = baseUrl;
    }

    private async request(path: string, options?: RequestInit): Promise<{ ok: boolean; status: number; data: unknown }> {
        const response = await fetch(`${this.baseUrl}${path}`, options);
        let data: unknown = null;
        try {
            data = await response.json();
        } catch (error) {
            data = null;
        }
        return { ok: response.ok, status: response.status, data };
    }

    async fetchSummary(params: DashboardSummaryParams = {}): Promise<{
        visitor_total_count?: number;
        bot_total_count?: number;
        total_music?: number;
        total_gallery?: number;
        total_video?: number;
        total_projects?: number;
        total_roadmaps?: number;
        total_built_apps?: number;
        device_breakdown?: Array<{ label?: string; count?: number }>;
    }> {
        const { recent_limit = 0 } = params;
        const queryParams = new URLSearchParams({ recent_limit: String(recent_limit) });
        const response = await fetch(`${this.baseUrl}/dashboard-summary?${queryParams.toString()}`);
        if (!response.ok) {
            throw new Error("Failed to fetch dashboard summary");
        }
        return response.json();
    }

    async fetchRecentActivity(params: PaginatedParams = {}): Promise<{ data?: unknown[]; total?: number }> {
        const { page = 1, perPage = 10, order = "desc", search = "" } = params;
        const queryParams = new URLSearchParams({ page: String(page), perPage: String(perPage), order, search });
        const response = await fetch(`${this.baseUrl}/recent-activity?${queryParams.toString()}`);
        if (!response.ok) {
            throw new Error("Failed to fetch recent activity");
        }
        return response.json();
    }

    async fetchVisits(params: PaginatedParams = {}): Promise<{ data?: unknown[]; total?: number }> {
        const { page = 1, perPage = 10, order = "desc", search = "" } = params;
        const queryParams = new URLSearchParams({ page: String(page), perPage: String(perPage), order, search });
        const response = await fetch(`${this.baseUrl}/visits-list?${queryParams.toString()}`);
        if (!response.ok) {
            throw new Error("Failed to fetch visits");
        }
        return response.json();
    }

    async deleteActivity(recordIds: string[]): Promise<{ ok?: boolean; data?: unknown }> {
        const result = await this.request("/delete-activity", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ record_ids: recordIds }),
        });
        return { ok: result.ok, data: result.data };
    }

    async clearAllActivity(): Promise<{ ok?: boolean; data?: unknown }> {
        const result = await this.request("/clear-all-activity", { method: "DELETE" });
        return { ok: result.ok, data: result.data };
    }

    async deleteVisit(recordId: string): Promise<{ ok?: boolean; data?: unknown }> {
        const result = await this.request(`/delete-visits/${recordId}`, { method: "DELETE" });
        return { ok: result.ok, data: result.data };
    }

    async clearAllVisitors(): Promise<{ ok?: boolean; data?: unknown }> {
        const result = await this.request("/clear-all-visitors", { method: "DELETE" });
        return { ok: result.ok, data: result.data };
    }
}
