import { IVisitorRepository } from "../interfaces/IVisitorRepository.js";

export class VisitorRepository implements IVisitorRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/delete-page-system-info") {
        this.baseUrl = baseUrl;
    }

    async deletePageSystemInfo(records: unknown[]): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch(this.baseUrl, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ records }),
        });

        if (!response.ok) {
            throw new Error("Failed to delete page system info");
        }

        return response.json();
    }
}
