import { AdminListOptions } from "./common.js";

export interface IAdminCrudRepository {
    fetchList(options?: AdminListOptions): Promise<{ data?: unknown[]; total?: number }>;
    add(formData: FormData): Promise<Response>;
    update(id: string | number, formData: FormData): Promise<Response>;
    remove(id: string | number): Promise<Response>;
}
