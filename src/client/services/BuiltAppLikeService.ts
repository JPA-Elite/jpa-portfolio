import { BuiltAppLikeRepository } from "../repositories/BuiltAppLikeRepository.js";
import type { IBuiltAppLikeRepository } from "../interfaces/IBuiltAppLikeRepository.js";

export class BuiltAppLikeService {
    private repository: IBuiltAppLikeRepository;

    constructor() {
        this.repository = new BuiltAppLikeRepository();
    }

    async fetchCounts(appId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCounts(appId);
        } catch (error) {
            console.error("BuiltAppLikeService Error:", error);
            throw error;
        }
    }

    async vote(appId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.vote(appId, isLike);
        } catch (error) {
            console.error("BuiltAppLikeService Error:", error);
            throw error;
        }
    }
}
