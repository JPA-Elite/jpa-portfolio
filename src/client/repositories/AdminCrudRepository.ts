import { IAdminCrudRepository } from "../interfaces/IAdminCrudRepository.js";
import { AdminListOptions } from "../interfaces/common.js";

export class AdminCrudRepository implements IAdminCrudRepository {
    private resource: string;
    private baseUrl: string;

    constructor(resource: string, baseUrl = "/admin/api") {
        this.resource = resource;
        this.baseUrl = baseUrl;
    }

    async fetchList(options: AdminListOptions = {}): Promise<{ data?: unknown[]; total?: number }> {
        const {
            page = 1,
            perPage = 10,
            order = "desc",
            search = "",
            ...extraParams
        } = options;
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("per_page", String(perPage));
        if (order) {
            params.set("order", order);
        }
        const normalizedSearch = String(search || "").trim();
        if (normalizedSearch) {
            params.set("search", normalizedSearch);
        }
        Object.entries(extraParams).forEach(([key, value]) => {
            if (value === undefined || value === null) {
                return;
            }
            const normalized = String(value).trim();
            if (!normalized) {
                return;
            }
            params.set(key, normalized);
        });

        const response = await fetch(
            `${this.baseUrl}/${this.resource}-list?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error(`Failed to fetch ${this.resource} list`);
        }

        return response.json();
    }

    async add(formData: FormData): Promise<Response> {
        return fetch(`${this.baseUrl}/add-${this.resource}`, {
            method: "POST",
            body: formData,
        });
    }

    async update(id: string | number, formData: FormData): Promise<Response> {
        return fetch(`${this.baseUrl}/update-${this.resource}/${id}`, {
            method: "PUT",
            body: formData,
        });
    }

    async remove(id: string | number): Promise<Response> {
        return fetch(`${this.baseUrl}/delete-${this.resource}/${id}`, {
            method: "DELETE",
        });
    }
}
