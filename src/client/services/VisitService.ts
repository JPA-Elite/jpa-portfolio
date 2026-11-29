import { VisitRepository } from "../repositories/VisitRepository.js";
import type { IVisitRepository } from "../interfaces/IVisitRepository.js";

export class VisitService {
    private repository: IVisitRepository;

    constructor() {
        this.repository = new VisitRepository();
    }

    /**
     * Get total visits (handles logic, fallback, etc.)
     * @returns {Promise<{ visitor_total_count?: number; bot_total_count?: number; total_count?: number }>}
     */
    async getVisitCount(): Promise<{ visitor_total_count?: number; bot_total_count?: number; total_count?: number }> {
        try {
            const count = await this.repository.fetchVisitCount();
            return count;
        } catch (error) {
            console.error("VisitService Error:", error);
            return { visitor_total_count: 0, bot_total_count: 0, total_count: 0 }; // fallback value
        }
    }
}
