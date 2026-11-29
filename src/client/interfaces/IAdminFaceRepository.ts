export interface IAdminFaceRepository {
    register(frames: string[]): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
    verify(frames: string[]): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
}
