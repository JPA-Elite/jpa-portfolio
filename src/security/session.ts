import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "portfolio_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const FLASH_KEY = "_flashes";

export type SessionData = Record<string, any>;

export type FlashMessage = { message: string; category: string };

function _secret(): string {
  return process.env.SECRET_KEY ?? process.env.FLASK_SECRET_KEY ?? "dev-insecure-session-secret";
}

function _sign(payload: string): string {
  return createHmac("sha256", _secret()).update(payload).digest("base64url");
}

function _signature_matches(payload: string, signature: string): boolean {
  const expected = _sign(payload);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function encode_session(data: SessionData): string {
  const payload = Buffer.from(JSON.stringify(data), "utf-8").toString("base64url");
  return `${payload}.${_sign(payload)}`;
}

export function decode_session(raw: string | undefined | null): SessionData {
  if (!raw) {
    return {};
  }
  const separator = raw.lastIndexOf(".");
  if (separator <= 0) {
    return {};
  }
  const payload = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  if (!_signature_matches(payload, signature)) {
    return {};
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as SessionData;
    }
  } catch {
    return {};
  }
  return {};
}

export class SessionStore {
  private _data: SessionData;
  private _dirty = false;

  constructor(data: SessionData = {}) {
    this._data = { ...data };
  }

  static async load(): Promise<SessionStore> {
    const store = await cookies();
    return new SessionStore(decode_session(store.get(SESSION_COOKIE)?.value));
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
    store.set(SESSION_COOKIE, encode_session(this._data), {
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
