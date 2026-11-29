// services/AdminCrudService.ts
import { AdminCrudRepository } from "../repositories/AdminCrudRepository.js";
import type { IAdminCrudRepository } from "../interfaces/IAdminCrudRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminCrudService {
    private repository: IAdminCrudRepository;

    constructor(resource: string) {
        this.repository = new AdminCrudRepository(resource);
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        try {
            return await this.repository.fetchList(options);
        } catch (error) {
            console.error("AdminCrudService Error:", error);
            throw error;
        }
    }

    async add(formData: FormData): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.add(formData));
    }

    async update(id: string | number, formData: FormData): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.update(id, formData));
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
            console.error("AdminCrudService Error:", error);
            throw error;
        }
    }
}
