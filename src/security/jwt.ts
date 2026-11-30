import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "portfolio_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const SESSION_ISSUER = "jpa-profile";
export const SESSION_AUDIENCE = "admin-panel";

export type SessionData = Record<string, any>;

const RESERVED_CLAIMS = new Set(["iss", "aud", "exp", "iat", "jti", "nbf", "sub"]);

function _secret_key(): Uint8Array {
  const value =
    process.env.SECRET_KEY ?? process.env.FLASK_SECRET_KEY ?? "dev-insecure-session-secret";
  return new TextEncoder().encode(value);
}

function _claims(data: SessionData): Record<string, unknown> {
  const claims: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!RESERVED_CLAIMS.has(key)) {
      claims[key] = value;
    }
  }
  return claims;
}

export function new_session_id(): string {
  return globalThis.crypto.randomUUID();
}

export async function sign_session(
  data: SessionData,
  max_age_seconds: number = SESSION_MAX_AGE_SECONDS,
  jti: string = new_session_id(),
): Promise<string> {
  const issued_at = Math.floor(Date.now() / 1000);
  return new SignJWT(_claims(data))
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt(issued_at)
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setJti(jti)
    .setExpirationTime(issued_at + max_age_seconds)
    .sign(_secret_key());
}

export type SessionToken = {
  data: SessionData;
  jti: string | null;
  issued_at: number | null;
  expires_at: number | null;
};

const EMPTY_TOKEN: SessionToken = { data: {}, jti: null, issued_at: null, expires_at: null };

export async function read_session(raw: string | null | undefined): Promise<SessionToken> {
  if (!raw) {
    return EMPTY_TOKEN;
  }

  try {
    const { payload } = await jwtVerify(raw, _secret_key(), {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });

    const data: SessionData = {};
    for (const [key, value] of Object.entries(payload)) {
      if (!RESERVED_CLAIMS.has(key)) {
        data[key] = value;
      }
    }

    return {
      data,
      jti: typeof payload.jti === "string" ? payload.jti : null,
      issued_at: typeof payload.iat === "number" ? payload.iat : null,
      expires_at: typeof payload.exp === "number" ? payload.exp : null,
    };
  } catch {
    return EMPTY_TOKEN;
  }
}

export async function verify_session(raw: string | null | undefined): Promise<SessionData> {
  return (await read_session(raw)).data;
}
