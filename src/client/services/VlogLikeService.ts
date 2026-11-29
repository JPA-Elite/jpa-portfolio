import { VlogLikeRepository } from "../repositories/VlogLikeRepository.js";
import type { IVlogLikeRepository } from "../interfaces/IVlogLikeRepository.js";

export class VlogLikeService {
    private repository: IVlogLikeRepository;

    constructor() {
        this.repository = new VlogLikeRepository();
    }

    async toggleLike(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.toggleLike(vlogId);
        } catch (error) {
            console.error("VlogLikeService Error:", error);
            throw error;
        }
    }

    async fetchCountsBatch(vlogIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCountsBatch(vlogIds);
        } catch (error) {
            console.error("VlogLikeService Error:", error);
            throw error;
        }
    }

    async fetchCounts(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCounts(vlogId);
        } catch (error) {
            console.error("VlogLikeService Error:", error);
            throw error;
        }
    }
}
