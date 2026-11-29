import { IAdminOtpRepository } from "../interfaces/IAdminOtpRepository.js";

export class AdminOtpRepository implements IAdminOtpRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api/otp") {
        this.baseUrl = baseUrl;
    }

    private async request(path: string, options?: RequestInit): Promise<{ ok: boolean; status: number; data: unknown }> {
        const response = await fetch(`${this.baseUrl}${path}`, options);
        let data: unknown = null;
        try {
            data = await response.json();
        } catch (error) {
            data = null;
        }
        return { ok: response.ok, status: response.status, data };
    }

    async fetchEmail(): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.request("/email", { method: "GET" });
    }

    async saveEmail(email: string): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.request("/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
        });
    }

    async sendOtp(): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.request("/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
        });
    }

    async verifyOtp(otp: string): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.request("/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ otp }),
        });
    }

    async resetOtp(): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.request("/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
        });
    }
}
