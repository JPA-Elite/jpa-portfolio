export interface IGalleryLikeRepository {
    toggleLike(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
    fetchCountsBatch(galleryIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }>;
    fetchCounts(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
}
