export interface IMusicLikeRepository {
    fetchCountsBatch(musicIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }>;
    toggleVote(musicId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }>;
    fetchCounts(musicId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
}
