import { IBuiltAppLikeRepository } from "../interfaces/IBuiltAppLikeRepository.js";

export class BuiltAppLikeRepository implements IBuiltAppLikeRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/built-app-like") {
        this.baseUrl = baseUrl;
    }

    async fetchCounts(appId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const params = new URLSearchParams({ app_id: String(appId) });
        const response = await fetch(`${this.baseUrl}/counts?${params.toString()}`);

        if (!response.ok) {
            throw new Error("Failed to fetch built app like counts");
        }

        return response.json();
    }

    async vote(appId: string | number, isLike: boolean): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch(`${this.baseUrl}/vote`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ app_id: appId, is_like: Boolean(isLike) }),
        });

        if (!response.ok) {
            throw new Error("Failed to submit built app vote");
        }

        return response.json();
    }
}
