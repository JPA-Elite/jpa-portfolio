import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import {
  FACE_VERIFICATION_REQUIRED_ERROR,
  NOT_AUTHENTICATED_ERROR,
} from "@/constants/messages";
import { HTTPStatus } from "@/core/configurations";
import {
  ADMIN_FACE_PATH,
  ADMIN_LOGIN_REQUIRED_PATH,
  FACE_VERIFIED_SESSION_KEY,
  is_admin_path,
  is_public_admin_path,
} from "@/security/admin_access";
import { SESSION_COOKIE, verify_session } from "@/security/jwt";
import { resolve_domain_redirect, resolve_professional_redirect } from "@/site/domains";

const LOGIN_NONCE_COOKIE = "admin_login_nonce";
const LOGIN_ISSUED_COOKIE = "admin_login_issued_at";
const LOGIN_COOKIE_MAX_AGE = 60 * 30;

async function admin_guard_response(request: NextRequest): Promise<NextResponse | null> {
  const url = request.nextUrl;
  if (!is_admin_path(url.pathname) || is_public_admin_path(url.pathname)) {
    return null;
  }

  const session = await verify_session(request.cookies.get(SESSION_COOKIE)?.value);
  const user_id = session.user_id;
  const is_api = url.pathname.startsWith("/admin/api/");

  if (!user_id || session.role !== ROLE_ADMIN) {
    if (is_api) {
      return NextResponse.json(
        { ok: false, message: NOT_AUTHENTICATED_ERROR },
        { status: HTTPStatus.UNAUTHORIZED },
      );
    }
    return NextResponse.redirect(new URL(ADMIN_LOGIN_REQUIRED_PATH, url.origin));
  }

  if (!session[FACE_VERIFIED_SESSION_KEY]) {
    if (is_api) {
      return NextResponse.json(
        { ok: false, message: FACE_VERIFICATION_REQUIRED_ERROR, reason: "face_verification_required" },
        { status: HTTPStatus.FORBIDDEN },
      );
    }
    return NextResponse.redirect(new URL(ADMIN_FACE_PATH, url.origin));
  }

  return null;
}

function random_nonce(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl;
  const host = request.headers.get("host") ?? url.host;
  const scheme = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");

  try {
    const professional_target = resolve_professional_redirect(
      host,
      url.pathname,
      scheme,
      request.method,
    );
    if (professional_target) {
      return NextResponse.redirect(professional_target, 301);
    }
    const target = resolve_domain_redirect(
      host,
      url.pathname,
      url.search.replace(/^\?/, ""),
      scheme,
      request.method,
    );
    if (target) {
      return NextResponse.redirect(target, request.method === "GET" || request.method === "HEAD" ? 301 : 307);
    }
  } catch {
    void 0;
  }

  const guard = await admin_guard_response(request);
  if (guard) {
    return guard;
  }

  const request_headers = new Headers(request.headers);
  request_headers.set("x-pathname", url.pathname);
  request_headers.set("x-search", url.search);

  let nonce: string | null = null;
  let issued_at: string | null = null;
  if (url.pathname === "/admin/login") {
    nonce = request.cookies.get(LOGIN_NONCE_COOKIE)?.value ?? null;
    issued_at = request.cookies.get(LOGIN_ISSUED_COOKIE)?.value ?? null;
    if (!nonce) {
      nonce = random_nonce();
      issued_at = String(Date.now());
    }
    request_headers.set("x-admin-login-nonce", nonce);
    request_headers.set("x-admin-login-issued-at", issued_at ?? "");
  }

  const response = NextResponse.next({ request: { headers: request_headers } });

  if (url.pathname === "/admin/login" && nonce && !request.cookies.get(LOGIN_NONCE_COOKIE)) {
    response.cookies.set(LOGIN_NONCE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: "lax",
      path: "/admin",
      maxAge: LOGIN_COOKIE_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    });
    response.cookies.set(LOGIN_ISSUED_COOKIE, issued_at ?? String(Date.now()), {
      httpOnly: true,
      sameSite: "lax",
      path: "/admin",
      maxAge: LOGIN_COOKIE_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
