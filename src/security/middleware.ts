import { NextResponse } from "next/server";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import {
  FACE_VERIFICATION_REQUIRED_ERROR,
  LOGIN_ACCESS_ERROR,
  NOT_AUTHENTICATED_ERROR,
  PERMISSION_ACCESS_PAGE_ERROR,
} from "@/constants/messages";
import { HTTPStatus } from "@/core/configurations";
import { ok_error_response } from "@/core/responses";
import {
  ADMIN_FACE_PATH,
  ADMIN_LOGIN_PATH,
  ALLOWED_BEFORE_FACE_VERIFIED_PATHS,
  FACE_VERIFIED_SESSION_KEY,
} from "@/security/admin_access";
import { SessionStore } from "@/security/session";
import { append_flash } from "@/security/flash";

export {
  ADMIN_FACE_PATH,
  ADMIN_LOGIN_PATH,
  ALLOWED_BEFORE_FACE_VERIFIED_PATHS,
  FACE_VERIFIED_SESSION_KEY,
};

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
  const is_api = url.pathname.startsWith("/admin/api/");

  const user_id = session.get("user_id");
  if (!user_id) {
    if (is_api) {
      return ok_error_response(NOT_AUTHENTICATED_ERROR, HTTPStatus.UNAUTHORIZED);
    }
    const response = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, url.origin));
    append_flash(response, request, LOGIN_ACCESS_ERROR, "warning");
    return response;
  }

  const role = session.get("role");
  if (role !== ROLE_ADMIN) {
    if (is_api) {
      return ok_error_response(PERMISSION_ACCESS_PAGE_ERROR, HTTPStatus.FORBIDDEN);
    }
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
    if (is_api) {
      return ok_error_response(FACE_VERIFICATION_REQUIRED_ERROR, HTTPStatus.FORBIDDEN, {
        reason: "face_verification_required",
      });
    }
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
