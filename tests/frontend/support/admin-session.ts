import { encode_session, SESSION_COOKIE } from "../../../src/security/session";

export const PLAYWRIGHT_SESSION_SECRET = process.env.PLAYWRIGHT_SESSION_SECRET ?? "playwright-test-secret";
export const ROLE_ADMIN = "admin";
export const MFA_VERIFIED_SESSION_KEY = "mfa_verified";

export type AdminSessionData = Record<string, unknown>;

export const admin_session_data = (overrides: AdminSessionData = {}): AdminSessionData => {
  return {
    user_id: "playwright-admin",
    role: ROLE_ADMIN,
    mfa_verified: true,
    ...overrides,
  };
};

export const signed_session_cookie = async (data: AdminSessionData): Promise<string> => {
  process.env.SECRET_KEY = PLAYWRIGHT_SESSION_SECRET;
  return encode_session(data);
};

export const admin_cookie_name = SESSION_COOKIE;
