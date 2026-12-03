export const MFA_VERIFIED_SESSION_KEY = "mfa_verified";

export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_LOGIN_REQUIRED_PATH = "/admin/login-required";

export const ALLOWED_BEFORE_MFA_PATHS = new Set([
  "/admin/api/otp/send",
  "/admin/api/otp/verify",
  "/admin/api/otp/email",
  "/admin/api/otp/reset",
]);

export function is_admin_path(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function is_public_admin_path(pathname: string): boolean {
  return (
    pathname === ADMIN_LOGIN_PATH ||
    pathname === ADMIN_LOGIN_REQUIRED_PATH ||
    ALLOWED_BEFORE_MFA_PATHS.has(pathname)
  );
}
