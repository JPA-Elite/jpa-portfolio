export interface CommentFetchParams {
    basePath: string;
    idType: string;
    id: string | number;
    page?: number;
    limit?: number;
}

export interface CommentCreateParams {
    basePath: string;
    idType: string;
    id: string | number;
    authorName: string;
    text: string;
}

export interface CommentDeleteAllParams {
    basePath: string;
    idType: string;
    id: string | number;
}

export interface ICommentRepository {
    fetchComments(params: CommentFetchParams): Promise<{ ok?: boolean; data?: unknown }>;
    createComment(params: CommentCreateParams): Promise<{ ok?: boolean; data?: unknown }>;
    deleteComment(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
    deleteAllComments(params: CommentDeleteAllParams): Promise<{ ok?: boolean; data?: unknown }>;
    toggleCommentLike(basePath: string, commentId: string | number): Promise<{ ok?: boolean; data?: unknown }>;
    fetchAvatar(): Promise<{ ok?: boolean; data?: unknown }>;
    saveAvatar(avatarUrl: string): Promise<{ ok?: boolean; data?: unknown }>;
    uploadAvatar(formData: FormData): Promise<{ ok?: boolean; data?: unknown }>;
    removeAvatar(): Promise<{ ok?: boolean; data?: unknown }>;
    fetchUsername(): Promise<{ ok?: boolean; data?: unknown }>;
    saveUsername(displayName: string): Promise<{ ok?: boolean; data?: unknown }>;
}
