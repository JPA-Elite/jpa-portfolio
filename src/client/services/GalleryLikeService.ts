import { GalleryLikeRepository } from "../repositories/GalleryLikeRepository.js";
import type { IGalleryLikeRepository } from "../interfaces/IGalleryLikeRepository.js";

export class GalleryLikeService {
    private repository: IGalleryLikeRepository;

    constructor() {
        this.repository = new GalleryLikeRepository();
    }

    async toggleLike(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.toggleLike(galleryId);
        } catch (error) {
            console.error("GalleryLikeService Error:", error);
            throw error;
        }
    }

    async fetchCountsBatch(galleryIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCountsBatch(galleryIds);
        } catch (error) {
            console.error("GalleryLikeService Error:", error);
            throw error;
        }
    }

    async fetchCounts(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCounts(galleryId);
        } catch (error) {
            console.error("GalleryLikeService Error:", error);
            throw error;
        }
    }
}
