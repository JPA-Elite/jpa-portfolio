import { IVisitRepository } from "../interfaces/IVisitRepository.js";

export class VisitRepository implements IVisitRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api/visits") {
        this.baseUrl = baseUrl;
    }

    /**
     * Fetch total visits from API endpoint
     * @returns {Promise<{ visitor_total_count?: number; bot_total_count?: number; total_count?: number }>}
     */
    async fetchVisitCount(): Promise<{ visitor_total_count?: number; bot_total_count?: number; total_count?: number }> {
        try {
            const response = await fetch(`${this.baseUrl}/info`);
            if (!response.ok) throw new Error("Failed to fetch visit count");

            const data = await response.json();
            return data;
        } catch (error) {
            console.error("VisitRepository Error:", error);
            throw error;
        }
    }
}
