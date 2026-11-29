export interface IBookingRepository {
    send(payload: Record<string, unknown>): Promise<{ status?: number; data?: unknown }>;
}
