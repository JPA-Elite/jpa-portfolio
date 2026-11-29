import { AdminBookingRequestsRepository } from "../repositories/AdminBookingRequestsRepository.js";
import type { IAdminBookingRequestsRepository } from "../interfaces/IAdminBookingRequestsRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminBookingRequestsService {
    private repository: IAdminBookingRequestsRepository;

    constructor() {
        this.repository = new AdminBookingRequestsRepository();
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        try {
            return await this.repository.fetchList(options);
        } catch (error) {
            console.error("AdminBookingRequestsService Error:", error);
            throw error;
        }
    }

    async remove(id: string | number): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.remove(id));
    }

    async clearAll(): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.clearAll());
    }

    private async toResult(responsePromise: Promise<Response>): Promise<{ ok: boolean; data: unknown }> {
        try {
            const response = await responsePromise;
            let data: unknown = null;
            try { data = await response.json(); } catch (e) { data = null; }
            return { ok: response.ok, data };
        } catch (error) {
            console.error("AdminBookingRequestsService Error:", error);
            throw error;
        }
    }
}
