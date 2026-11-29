import { CommentRepository } from "../repositories/CommentRepository.js";
import type { ICommentRepository, CommentFetchParams, CommentCreateParams, CommentDeleteAllParams } from "../interfaces/ICommentRepository.js";

export class CommentService {
    private repository: ICommentRepository;

    constructor() {
        this.repository = new CommentRepository();
    }

    async fetchComments(params: CommentFetchParams): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchComments(params);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async createComment(params: CommentCreateParams): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.createComment(params);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async deleteComment(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.deleteComment(basePath, commentId);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async deleteAllComments(params: CommentDeleteAllParams): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.deleteAllComments(params);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async toggleCommentLike(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.toggleCommentLike(basePath, commentId);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async fetchAvatar(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchAvatar();
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async saveAvatar(avatarUrl: string): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.saveAvatar(avatarUrl);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async uploadAvatar(formData: FormData): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.uploadAvatar(formData);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async removeAvatar(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.removeAvatar();
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async fetchUsername(): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.fetchUsername();
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }

    async saveUsername(displayName: string): Promise<{ ok?: boolean; data?: unknown }> {
        try {
            return await this.repository.saveUsername(displayName);
        } catch (error) {
            console.error("CommentService Error:", error);
            throw error;
        }
    }
}
