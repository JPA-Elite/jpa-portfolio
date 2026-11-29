// services/AdminSettingsService.ts
import { AdminSettingsRepository } from "../repositories/AdminSettingsRepository.js";
import type { IAdminSettingsRepository } from "../interfaces/IAdminSettingsRepository.js";

export class AdminSettingsService {
    private repository: IAdminSettingsRepository;

    constructor() {
        this.repository = new AdminSettingsRepository();
    }

    async updateProfile(formData: FormData): Promise<{ ok: boolean; data: unknown }> {
        return this.toResult(this.repository.updateProfile(formData));
    }

    private async toResult(responsePromise: Promise<Response>): Promise<{ ok: boolean; data: unknown }> {
        try {
            const response = await responsePromise;
            let data: unknown = null;
            try { data = await response.json(); } catch (parseError) { data = null; }
            return { ok: response.ok, data };
        } catch (error) {
            console.error("AdminSettingsService Error:", error);
            throw error;
        }
    }
}
