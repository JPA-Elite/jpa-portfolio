import { AdminListOptions } from "./common.js";

export interface IAdminBookingRequestsRepository {
    fetchList(options?: AdminListOptions): Promise<{ data?: unknown[]; total?: number }>;
    remove(id: string | number): Promise<Response>;
    clearAll(): Promise<Response>;
}
