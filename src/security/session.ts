import { cookies } from "next/headers";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  type SessionData,
  type SessionToken,
  new_session_id,
  read_session,
  sign_session,
} from "@/security/jwt";
import {
  is_session_token_revoked,
  session_issued_before_cutoff,
} from "@/security/session_revocation";

export { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS };
export type { SessionData };

const FLASH_KEY = "_flashes";

export type FlashMessage = { message: string; category: string };

export async function encode_session(data: SessionData): Promise<string> {
  return sign_session(data);
}

export async function decode_session(raw: string | undefined | null): Promise<SessionData> {
  return (await read_session(raw)).data;
}

async function _live_session_data(token: SessionToken): Promise<SessionData> {
  const data = token.data;
  if (data.role !== ROLE_ADMIN || !data.user_id) {
    return data;
  }

  if (token.jti && (await is_session_token_revoked(token.jti))) {
    return {};
  }

  if (
    token.issued_at &&
    (await session_issued_before_cutoff(String(data.user_id), token.issued_at))
  ) {
    return {};
  }

  return data;
}

export class SessionStore {
  private _data: SessionData;
  private _dirty = false;
  private _jti: string;

  constructor(data: SessionData = {}, jti: string | null = null) {
    this._data = { ...data };
    this._jti = jti ?? new_session_id();
  }

  static async load(): Promise<SessionStore> {
    const store = await cookies();
    const token = await read_session(store.get(SESSION_COOKIE)?.value);
    return new SessionStore(await _live_session_data(token), token.jti);
  }

  get jti(): string {
    return this._jti;
  }

  get<T = any>(key: string, defaultValue: T | null = null): T | null {
    const value = this._data[key];
    return value === undefined ? (defaultValue as T | null) : (value as T);
  }

  has(key: string): boolean {
    return this._data[key] !== undefined;
  }

  set(key: string, value: any): void {
    this._data[key] = value;
    this._dirty = true;
  }

  pop(key: string, defaultValue: any = null): any {
    const value = this._data[key];
    delete this._data[key];
    this._dirty = true;
    return value === undefined ? defaultValue : value;
  }

  delete(key: string): void {
    delete this._data[key];
    this._dirty = true;
  }

  clear(): void {
    this._data = {};
    this._dirty = true;
  }

  to_dict(): SessionData {
    return { ...this._data };
  }

  flash(message: string, category: string = "warning"): void {
    const flashes: FlashMessage[] = this._data[FLASH_KEY] ?? [];
    flashes.push({ message, category });
    this._data[FLASH_KEY] = flashes;
    this._dirty = true;
  }

  get_flashed_messages(): FlashMessage[] {
    const flashes: FlashMessage[] = this._data[FLASH_KEY] ?? [];
    delete this._data[FLASH_KEY];
    this._dirty = true;
    return flashes;
  }

  async save(): Promise<void> {
    if (!this._dirty) {
      return;
    }
    const store = await cookies();
    store.set(SESSION_COOKIE, await sign_session(this._data, SESSION_MAX_AGE_SECONDS, this._jti), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
      secure: process.env.NODE_ENV === "production",
    });
    this._dirty = false;
  }

  async destroy(): Promise<void> {
    this._data = {};
    this._dirty = false;
    const store = await cookies();
    store.delete(SESSION_COOKIE);
  }
}
