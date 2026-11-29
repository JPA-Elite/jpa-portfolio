import { IGalleryLikeRepository } from "../interfaces/IGalleryLikeRepository.js";

export class GalleryLikeRepository implements IGalleryLikeRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api/gallery-like") {
        this.baseUrl = baseUrl;
    }

    async toggleLike(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const formData = new FormData();
        formData.append("gallery_id", JSON.stringify(galleryId));

        const response = await fetch(this.baseUrl, {
            method: "POST",
            body: formData,
        });

        if (!response.ok) {
            throw new Error("Failed to toggle gallery like");
        }

        return response.json();
    }

    async fetchCountsBatch(galleryIds: (string | number)[]): Promise<{ ok?: boolean; data?: unknown }> {
        const params = new URLSearchParams();
        params.set("gallery_ids", galleryIds.join(","));

        const response = await fetch(
            `${this.baseUrl}/counts/batch?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch gallery counts");
        }

        return response.json();
    }

    async fetchCounts(galleryId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        const response = await fetch(
            `${this.baseUrl}/counts?gallery_id=${encodeURIComponent(String(galleryId))}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch gallery count");
        }

        return response.json();
    }
}
