export interface IVlogLikeRepository {
    toggleLike(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
    fetchCountsBatch(vlogIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }>;
    fetchCounts(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
}
