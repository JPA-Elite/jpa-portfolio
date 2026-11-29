import { MusicRepository } from "../repositories/MusicRepository.js";
import type { IMusicRepository } from "../interfaces/IMusicRepository.js";

export class MusicService {
    private repository: IMusicRepository;

    constructor() {
        this.repository = new MusicRepository();
    }

    async fetchMusicList(params?: URLSearchParams | Record<string, string>): Promise<unknown[]> {
        try {
            return await this.repository.fetchMusicList(params);
        } catch (error) {
            console.error("MusicService Error:", error);
            throw error;
        }
    }

    async fetchCategories(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchCategories();
        } catch (error) {
            console.error("MusicService Error:", error);
            throw error;
        }
    }
}
