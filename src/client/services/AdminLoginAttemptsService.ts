// services/AdminLoginAttemptsService.ts
import { AdminLoginAttemptsRepository } from "../repositories/AdminLoginAttemptsRepository.js";
import type { IAdminLoginAttemptsRepository } from "../interfaces/IAdminLoginAttemptsRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminLoginAttemptsService {
    private repository: IAdminLoginAttemptsRepository;

    constructor() {
        this.repository = new AdminLoginAttemptsRepository();
    }

    async fetchClientIp(): Promise<{ ip?: string }> {
        try {
            return await this.repository.fetchClientIp();
        } catch (error) {
            console.error("AdminLoginAttemptsService Error:", error);
            throw error;
        }
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        try {
            return await this.repository.fetchList(options);
        } catch (error) {
            console.error("AdminLoginAttemptsService Error:", error);
            throw error;
        }
    }

    async remove(id: string | number): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.remove(id));
    }

    private async toResult(responsePromise: Promise<Response>): Promise<{ ok: boolean; data: unknown }> {
        try {
            const response = await responsePromise;
            let data: unknown = null;
            try { data = await response.json(); } catch (parseError) { data = null; }
            return { ok: response.ok, data };
        } catch (error) {
            console.error("AdminLoginAttemptsService Error:", error);
            throw error;
        }
    }
}
