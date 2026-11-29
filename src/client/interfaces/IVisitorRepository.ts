export interface IVisitorRepository {
    deletePageSystemInfo(records: unknown[]): Promise<{ ok?: boolean; data?: unknown }>;
}
