export interface IVisitRepository {
    fetchVisitCount(): Promise<{ visitor_total_count?: number; bot_total_count?: number; total_count?: number }>;
}
