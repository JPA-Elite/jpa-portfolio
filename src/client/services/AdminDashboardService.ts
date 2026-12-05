// services/AdminDashboardService.ts
import { AdminDashboardRepository } from "../repositories/AdminDashboardRepository.js";
import type { IAdminDashboardRepository, DashboardSummaryParams, PaginatedParams } from "../interfaces/IAdminDashboardRepository.js";

export class AdminDashboardService {
    private repository: IAdminDashboardRepository;

    constructor() {
        this.repository = new AdminDashboardRepository();
    }

    async fetchSummary(params: DashboardSummaryParams = { recent_limit: 0 }): Promise<{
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
        try {
            return await this.repository.fetchSummary(params);
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async fetchRecentActivity(params: PaginatedParams = {}): Promise<{ data?: unknown[]; total?: number }> {
        try {
            return await this.repository.fetchRecentActivity(params);
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async fetchVisits(params: PaginatedParams = {}): Promise<{ data?: unknown[]; total?: number }> {
        try {
            return await this.repository.fetchVisits(params);
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async deleteActivity(recordIds: string[]): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.deleteActivity(recordIds);
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async clearAllActivity(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.clearAllActivity();
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async deleteVisit(recordId: string): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.deleteVisit(recordId);
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }

    async clearAllVisitors(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.clearAllVisitors();
        } catch (error) {
            console.error("AdminDashboardService Error:", error);
            throw error;
        }
    }
}
