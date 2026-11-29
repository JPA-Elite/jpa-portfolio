export interface IMusicRepository {
    fetchMusicList(params?: URLSearchParams | Record<string, string>): Promise<unknown[]>;
    fetchCategories(): Promise<{ ok?: boolean; data?: unknown }>;
}
