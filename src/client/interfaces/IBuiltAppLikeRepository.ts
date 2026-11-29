export interface IBuiltAppLikeRepository {
    fetchCounts(appId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
    vote(appId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }>;
}
