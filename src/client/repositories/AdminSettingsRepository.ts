import { IAdminSettingsRepository } from "../interfaces/IAdminSettingsRepository.js";

export class AdminSettingsRepository implements IAdminSettingsRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api") {
        this.baseUrl = baseUrl;
    }

    async updateProfile(formData: FormData): Promise<Response> {
        return fetch(`${this.baseUrl}/update-profile`, {
            method: "POST",
            body: formData,
        });
    }
}
