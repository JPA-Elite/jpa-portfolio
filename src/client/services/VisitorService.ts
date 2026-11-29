import { VisitorRepository } from "../repositories/VisitorRepository.js";
import type { IVisitorRepository } from "../interfaces/IVisitorRepository.js";

export class VisitorService {
    private repository: IVisitorRepository;

    constructor() {
        this.repository = new VisitorRepository();
    }

    async deletePageSystemInfo(records: unknown[]): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.deletePageSystemInfo(records);
        } catch (error) {
            console.error("VisitorService Error:", error);
            throw error;
        }
    }
}
