export const FACE_VERIFIED_SESSION_KEY = "face_verified";

export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_LOGIN_REQUIRED_PATH = "/admin/login-required";
export const ADMIN_FACE_PATH = "/admin/face-recognition";

export const ALLOWED_BEFORE_FACE_VERIFIED_PATHS = new Set([
  "/admin/api/face/register",
  "/admin/api/face/verify",
  "/admin/api/face/records",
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
    pathname === ADMIN_FACE_PATH ||
    ALLOWED_BEFORE_FACE_VERIFIED_PATHS.has(pathname)
  );
}
