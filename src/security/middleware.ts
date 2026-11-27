import { NextResponse } from "next/server";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { LOGIN_ACCESS_ERROR, PERMISSION_ACCESS_PAGE_ERROR } from "@/constants/messages";
import { SessionStore } from "@/security/session";
import { append_flash } from "@/security/flash";

export const FACE_VERIFIED_SESSION_KEY = "face_verified";

export const ALLOWED_BEFORE_FACE_VERIFIED_PATHS = new Set([
  "/admin/api/face/register",
  "/admin/api/face/verify",
  "/admin/api/face/records",
  "/admin/api/otp/send",
  "/admin/api/otp/verify",
  "/admin/api/otp/email",
  "/admin/api/otp/reset",
]);

export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_FACE_PATH = "/admin/face-recognition";

export type AdminHandler = (
  request: Request,
  session: SessionStore,
) => Promise<Response> | Response;

export async function admin_login_required(
  request: Request,
  handler: AdminHandler,
): Promise<Response> {
  const session = await SessionStore.load();
  const url = new URL(request.url);

  const user_id = session.get("user_id");
  if (!user_id) {
    const response = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, url.origin));
    append_flash(response, request, LOGIN_ACCESS_ERROR, "warning");
    return response;
  }

  const role = session.get("role");
  if (role !== ROLE_ADMIN) {
    const response = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, url.origin));
    append_flash(response, request, PERMISSION_ACCESS_PAGE_ERROR, "danger");
    return response;
  }

  const request_path = url.pathname;
  const needs_face = !session.get(FACE_VERIFIED_SESSION_KEY);
  const exempt =
    request_path === ADMIN_FACE_PATH ||
    request_path === ADMIN_LOGIN_PATH ||
    ALLOWED_BEFORE_FACE_VERIFIED_PATHS.has(request_path);

  if (needs_face && !exempt) {
    await session.save();
    return NextResponse.redirect(new URL(ADMIN_FACE_PATH, url.origin));
  }

  return handler(request, session);
}

export function is_admin_authenticated(session: SessionStore): boolean {
  return Boolean(session.get("user_id")) && session.get("role") === ROLE_ADMIN;
}

export function is_face_verified(session: SessionStore): boolean {
  return Boolean(session.get(FACE_VERIFIED_SESSION_KEY));
}
