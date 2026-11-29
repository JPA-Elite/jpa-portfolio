export interface IAdminOtpRepository {
    fetchEmail(): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
    saveEmail(email: string): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
    sendOtp(): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
    verifyOtp(otp: string): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
    resetOtp(): Promise<{ ok?: boolean; status?: number; data?: unknown }>;
}
