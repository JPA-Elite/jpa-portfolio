import { cookies } from "next/headers";
import { NOT_AUTHENTICATED_ERROR } from "@/constants/messages";
import { HTTPStatus } from "@/core/configurations";
import { ok_error_response, ok_response } from "@/core/responses";
import { SESSION_COOKIE, read_session } from "@/security/jwt";
import { SessionStore } from "@/security/session";
import { list_active_sessions, revoke_registered_session } from "@/security/session_registry";

async function _current_jti(): Promise<string | null> {
  const token = await read_session((await cookies()).get(SESSION_COOKIE)?.value);
  return token.jti;
}

export async function admin_session_list_route(): Promise<Response> {
  const session = await SessionStore.load();
  const user_id = String(session.get("user_id") ?? "");
  if (!user_id) {
    return ok_error_response(NOT_AUTHENTICATED_ERROR, HTTPStatus.UNAUTHORIZED);
  }

  const current_jti = await _current_jti();
  const rows = await list_active_sessions(user_id);
  const sessions = rows.map((row) => ({
    jti: row.jti,
    username: row.username,
    ip: row.ip,
    user_agent: row.user_agent,
    created_at: row.created_at,
    last_seen_at: row.last_seen_at,
    expires_at: row.expires_at,
    current: row.jti === current_jti,
  }));

  return ok_response(null, HTTPStatus.OK, { sessions });
}

export async function admin_session_revoke_route(jti: string): Promise<Response> {
  const session = await SessionStore.load();
  const user_id = String(session.get("user_id") ?? "");
  if (!user_id) {
    return ok_error_response(NOT_AUTHENTICATED_ERROR, HTTPStatus.UNAUTHORIZED);
  }

  const revoked = await revoke_registered_session(jti, user_id);
  if (!revoked) {
    return ok_error_response("Session not found", HTTPStatus.NOT_FOUND);
  }

  const current_jti = await _current_jti();
  return ok_response("Session revoked", HTTPStatus.OK, { current: jti === current_jti });
}
