export interface AdminListOptions {
    page?: number;
    perPage?: number;
    order?: string;
    search?: string;
}

export interface PaginatedParams {
    page?: number;
    perPage?: number;
    order?: string;
    search?: string;
}

export interface DashboardSummaryParams {
    recent_limit?: number;
}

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