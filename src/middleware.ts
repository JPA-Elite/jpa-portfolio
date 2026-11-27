import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { resolve_domain_redirect, resolve_professional_redirect } from "@/site/domains";

const LOGIN_NONCE_COOKIE = "admin_login_nonce";
const LOGIN_ISSUED_COOKIE = "admin_login_issued_at";
const LOGIN_COOKIE_MAX_AGE = 60 * 30;

function random_nonce(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function middleware(request: NextRequest): NextResponse {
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
