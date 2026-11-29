import { IVlogLikeRepository } from "../interfaces/IVlogLikeRepository.js";

export class VlogLikeRepository implements IVlogLikeRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/vlog-like") {
        this.baseUrl = baseUrl;
    }

    async toggleLike(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const formData = new FormData();
        formData.append("vlog_id", JSON.stringify(vlogId));

        const response = await fetch(this.baseUrl, {
            method: "POST",
            body: formData,
        });

        if (!response.ok) {
            throw new Error("Failed to toggle vlog like");
        }

        return response.json();
    }

    async fetchCountsBatch(vlogIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        const params = new URLSearchParams();
        params.set("vlog_ids", vlogIds.join(","));

        const response = await fetch(
            `${this.baseUrl}/counts/batch?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch vlog counts");
        }

        return response.json();
    }

    async fetchCounts(vlogId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch(
            `${this.baseUrl}/counts?vlog_id=${encodeURIComponent(String(vlogId))}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch vlog count");
        }

        return response.json();
    }
}
