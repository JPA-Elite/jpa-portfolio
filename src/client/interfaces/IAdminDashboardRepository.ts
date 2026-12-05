// interfaces/IAdminDashboardRepository.ts

export interface DashboardSummaryParams {
    recent_limit?: number;
}

export interface PaginatedParams {
    page?: number;
    perPage?: number;
    order?: string;
    search?: string;
}

export interface IAdminDashboardRepository {
    fetchSummary(params?: DashboardSummaryParams): Promise<{
        visitor_total_count?: number;
        bot_total_count?: number;
        total_music?: number;
        total_gallery?: number;
        total_video?: number;
        total_projects?: number;
        total_roadmaps?: number;
        total_built_apps?: number;
        device_breakdown?: Array<{ label?: string; count?: number }>;
    }>;
    fetchRecentActivity(params?: PaginatedParams): Promise<{ data?: unknown[]; total?: number }>;
    fetchVisits(params?: PaginatedParams): Promise<{ data?: unknown[]; total?: number }>;
    deleteActivity(recordIds: string[]): Promise<{ ok?: boolean; data?: unknown }>;
    clearAllActivity(): Promise<{ ok?: boolean; data?: unknown }>;
    deleteVisit(recordId: string): Promise<{ ok?: boolean; data?: unknown }>;
    clearAllVisitors(): Promise<{ ok?: boolean; data?: unknown }>;
}
