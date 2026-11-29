import { ICommentRepository, CommentFetchParams, CommentCreateParams, CommentDeleteAllParams } from "../interfaces/ICommentRepository.js";

export class CommentRepository implements ICommentRepository {
    private baseUrl: string;

    constructor(baseUrl = "/api") {
        this.baseUrl = baseUrl;
    }

    private async request(url: string, options?: RequestInit): Promise<{ ok: boolean; status: number; data: unknown }> {
        const response = await fetch(url, options);
        let data: unknown = null;
        try {
            data = await response.json();
        } catch (error) {
            data = null;
        }
        return { ok: response.ok, status: response.status, data };
    }

    async fetchComments(params: CommentFetchParams): Promise<{ ok?: boolean; data?: unknown }> {
        const { basePath, idType, id, page, limit } = params;
        const queryParams = new URLSearchParams({
            [idType]: String(id),
            page: String(page),
            limit: String(limit),
        });
        return this.request(`${this.baseUrl}/${basePath}?${queryParams.toString()}`);
    }

    async createComment(params: CommentCreateParams): Promise<{ ok?: boolean; data?: unknown }> {
        const { basePath, idType, id, authorName, text } = params;
        const body: Record<string, unknown> = {
            author_name: authorName,
            text,
        };
        body[idType] = id;

        return this.request(`${this.baseUrl}/${basePath}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    }

    async deleteComment(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/${basePath}/${commentId}`, {
            method: "DELETE",
        });
    }

    async deleteAllComments(params: CommentDeleteAllParams): Promise<{ ok?: boolean; data?: unknown }> {
        const { basePath, idType, id } = params;
        const body: Record<string, unknown> = {};
        body[idType] = id;

        return this.request(`${this.baseUrl}/${basePath}/delete-all`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    }

    async toggleCommentLike(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/${basePath}/like`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ comment_id: commentId }),
        });
    }

    async fetchAvatar(): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-avatar`, { method: "GET" });
    }

    async saveAvatar(avatarUrl: string): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-avatar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ avatar_url: avatarUrl }),
        });
    }

    async uploadAvatar(formData: FormData): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-avatar/upload`, {
            method: "POST",
            body: formData,
        });
    }

    async removeAvatar(): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-avatar`, { method: "DELETE" });
    }

    async fetchUsername(): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-username`, { method: "GET" });
    }

    async saveUsername(displayName: string): Promise<{ ok?: boolean; data?: unknown }> {
        return this.request(`${this.baseUrl}/comment-username`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ display_name: displayName }),
        });
    }
}
