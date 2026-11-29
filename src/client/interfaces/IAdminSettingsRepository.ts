export interface IAdminSettingsRepository {
    updateProfile(formData: FormData): Promise<Response>;
}
