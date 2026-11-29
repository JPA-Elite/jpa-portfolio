import { IAdminFaceRepository } from "../interfaces/IAdminFaceRepository.js";

export class AdminFaceRepository implements IAdminFaceRepository {
    private baseUrl: string;

    constructor(baseUrl = "/admin/api/face") {
        this.baseUrl = baseUrl;
    }

    private async post(path: string, frames: string[]): Promise<{ ok: boolean; status: number; data: unknown }> {
        const response = await fetch(`${this.baseUrl}/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_b64_list: frames }),
        });

        let data: unknown = null;
        try {
            data = await response.json();
        } catch (error) {
            data = null;
        }

        return { ok: response.ok, status: response.status, data };
    }

    async register(frames: string[]): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.post("register", frames);
    }

    async verify(frames: string[]): Promise<{ ok?: boolean; status?: number; data?: unknown }> {
        return this.post("verify", frames);
    }
}
