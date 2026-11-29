import { AdminListOptions } from "./common.js";

export interface IAdminLoginAttemptsRepository {
    fetchClientIp(): Promise<{ ip?: string }>;
    fetchList(options?: AdminListOptions): Promise<{ data?: unknown[]; total?: number }>;
    remove(id: string | number): Promise<Response>;
}
