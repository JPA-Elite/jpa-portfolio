import { MusicLikeRepository } from "../repositories/MusicLikeRepository.js";
import type { IMusicLikeRepository } from "../interfaces/IMusicLikeRepository.js";

export class MusicLikeService {
    private repository: IMusicLikeRepository;

    constructor() {
        this.repository = new MusicLikeRepository();
    }

    async fetchCountsBatch(musicIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCountsBatch(musicIds);
        } catch (error) {
            console.error("MusicLikeService Error:", error);
            throw error;
        }
    }

    async toggleVote(musicId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.toggleVote(musicId, isLike);
        } catch (error) {
            console.error("MusicLikeService Error:", error);
            throw error;
        }
    }

    async fetchCounts(musicId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCounts(musicId);
        } catch (error) {
            console.error("MusicLikeService Error:", error);
            throw error;
        }
    }
}
