import { IMusicRepository } from "../interfaces/IMusicRepository.js";

export class MusicRepository implements IMusicRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/music-list") {
        this.baseUrl = baseUrl;
    }

    async fetchMusicList(params?: URLSearchParams | Record<string, string>): Promise<unknown[]> {
        const query = params instanceof URLSearchParams
            ? params.toString()
            : new URLSearchParams(params || {}).toString();

        const response = await fetch(`${this.baseUrl}?${query}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch music list: ${response.status}`);
        }

        return response.json();
    }

    async fetchCategories(): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch("/api/music-categories");
        if (!response.ok) {
            throw new Error(`Failed to fetch categories: ${response.status}`);
        }
        return response.json();
    }
}
