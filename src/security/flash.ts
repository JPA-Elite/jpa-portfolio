import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export type FlashMessage = { id: string; message: string; category: string };

export const FLASH_COOKIE = "portfolio_flash";
const FLASH_MAX_AGE_SECONDS = 60;

function new_flash_id(): string {
  const crypto_api = globalThis.crypto;
  if (crypto_api && typeof crypto_api.randomUUID === "function") {
    return crypto_api.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function parse_flashes(raw: string | undefined | null): FlashMessage[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry) => entry && typeof entry === "object")
      .map((entry, index) => ({
        id: String(entry.id ?? `legacy-${index}`),
        message: String(entry.message ?? ""),
        category: String(entry.category ?? "warning"),
      }))
      .filter((entry) => entry.message.length > 0);
  } catch {
    return [];
  }
}

function serialize_flashes(messages: FlashMessage[]): string {
  return encodeURIComponent(JSON.stringify(messages.slice(-10)));
}

function cookie_from_header(header: string | null, name: string): string | undefined {
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return undefined;
}

export async function read_flashes(): Promise<FlashMessage[]> {
  const store = await cookies();
  return parse_flashes(store.get(FLASH_COOKIE)?.value);
}

export async function set_flash(message: string, category: string = "warning"): Promise<void> {
  const store = await cookies();
  const messages = parse_flashes(store.get(FLASH_COOKIE)?.value);
  messages.push({ id: new_flash_id(), message, category });
  store.set(FLASH_COOKIE, serialize_flashes(messages), {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: FLASH_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function append_flash(
  response: NextResponse,
  request: Request,
  message: string,
  category: string = "warning",
): void {
  const existing =
    response.cookies.get(FLASH_COOKIE)?.value ??
    cookie_from_header(request.headers.get("cookie"), FLASH_COOKIE);
  const messages = parse_flashes(existing);
  messages.push({ id: new_flash_id(), message, category });
  response.cookies.set(FLASH_COOKIE, serialize_flashes(messages), {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: FLASH_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}
