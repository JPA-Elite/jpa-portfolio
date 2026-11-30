import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { LOGOUT_SUCCESS_MSG } from "@/constants/messages";
import { request_origin } from "@/lib/request-origin";
import { SESSION_COOKIE, read_session } from "@/security/jwt";
import { SessionStore } from "@/security/session";
import { revoke_session_token } from "@/security/session_revocation";
import { append_flash } from "@/security/flash";

export async function GET(request: Request) {
  const token = await read_session((await cookies()).get(SESSION_COOKIE)?.value);
  await revoke_session_token(token.jti, token.expires_at);

  const session = await SessionStore.load();
  await session.destroy();

  const response = NextResponse.redirect(new URL("/admin/login", request_origin(request)));
  append_flash(response, request, LOGOUT_SUCCESS_MSG, "success");
  return response;
}
