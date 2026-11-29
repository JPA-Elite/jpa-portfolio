import { IMusicLikeRepository } from "../interfaces/IMusicLikeRepository.js";

export class MusicLikeRepository implements IMusicLikeRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/music-like") {
        this.baseUrl = baseUrl;
    }

    async fetchCountsBatch(musicIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        const ids = Array.isArray(musicIds) ? musicIds.join(",") : String(musicIds || "");
        const params = new URLSearchParams({ music_ids: ids });
        const response = await fetch(`${this.baseUrl}/counts/batch?${params.toString()}`);

        if (!response.ok) {
            throw new Error("Failed to fetch music like counts");
        }

        return response.json();
    }

    async toggleVote(musicId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch(`${this.baseUrl}/vote`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ music_id: musicId, is_like: Boolean(isLike) }),
        });

        if (!response.ok) {
            throw new Error("Failed to toggle music vote");
        }

        return response.json();
    }

    async fetchCounts(musicId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const params = new URLSearchParams({ music_id: String(musicId) });
        const response = await fetch(`${this.baseUrl}/counts?${params.toString()}`);

        if (!response.ok) {
            throw new Error("Failed to fetch music like counts");
        }

        return response.json();
    }
}
