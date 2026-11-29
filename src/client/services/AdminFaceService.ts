import { AdminFaceRepository } from "../repositories/AdminFaceRepository.js";
import type { IAdminFaceRepository } from "../interfaces/IAdminFaceRepository.js";

export class AdminFaceService {
    private repository: IAdminFaceRepository;

    constructor() {
        this.repository = new AdminFaceRepository();
    }

    async register(frames: string[]): Promise<unknown> {
        try {
            return this.toPayload(await this.repository.register(frames), "Failed to register face.");
        } catch (error) {
            console.error("AdminFaceService Error:", error);
            throw error;
        }
    }

    async verify(frames: string[]): Promise<unknown> {
        try {
            return this.toPayload(await this.repository.verify(frames), "Failed to verify face.");
        } catch (error) {
            console.error("AdminFaceService Error:", error);
            throw error;
        }
    }

    private toPayload(result: { ok?: boolean; status?: number; data?: unknown }, fallback: string): unknown {
        if (!result.ok || !result.data || (result.data as Record<string, unknown>)?.ok !== true) {
            const message = (result.data && (result.data as Record<string, unknown>).message) || fallback;
            throw new Error(String(message));
        }

        return result.data;
    }
}
