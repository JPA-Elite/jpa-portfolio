import { AdminOtpRepository } from "../repositories/AdminOtpRepository.js";
import type { IAdminOtpRepository } from "../interfaces/IAdminOtpRepository.js";

export class AdminOtpService {
    private repository: IAdminOtpRepository;

    constructor() {
        this.repository = new AdminOtpRepository();
    }

    async fetchEmail(): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        try {
            return await this.repository.fetchEmail();
        } catch (error) {
            console.error("AdminOtpService Error:", error);
            throw error;
        }
    }

    async saveEmail(email: string): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        try {
            return await this.repository.saveEmail(email);
        } catch (error) {
            console.error("AdminOtpService Error:", error);
            throw error;
        }
    }

    async sendOtp(): Promise<unknown> {
        try {
            return this.toPayload(await this.repository.sendOtp(), "Failed to send OTP.");
        } catch (error) {
            console.error("AdminOtpService Error:", error);
            throw error;
        }
    }

    async verifyOtp(otp: string): Promise<unknown> {
        try {
            return this.toPayload(await this.repository.verifyOtp(otp), "Failed to verify OTP.");
        } catch (error) {
            console.error("AdminOtpService Error:", error);
            throw error;
        }
    }

    async resetOtp(): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        try {
            return await this.repository.resetOtp();
        } catch (error) {
            console.error("AdminOtpService Error:", error);
            throw error;
        }
    }

    private toPayload(result: { ok?: boolean; status?: number; data?: unknown }, fallback: string): unknown {
        if (!result.ok || !result.data || (result.data as Record<string, unknown>)?.ok !== true) {
            const message = (result.data && (result.data as Record<string, unknown>).message) || fallback;
            const data = result.data as Record<string, unknown> | undefined;
            const error = new Error(String(message)) as Error & {
                status?: number;
                retry_after_seconds?: number;
                attempts_remaining?: number;
                reason?: string;
            };
            error.status = result.status;
            error.retry_after_seconds = data?.retry_after_seconds as number | undefined;
            error.attempts_remaining = data?.attempts_remaining as number | undefined;
            error.reason = data?.reason as string | undefined;
            throw error;
        }

        return result.data;
    }
}
