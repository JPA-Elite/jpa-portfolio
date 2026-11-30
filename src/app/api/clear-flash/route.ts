import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const FLASH_COOKIE = "portfolio_flash";
const FLASH_MAX_AGE_SECONDS = 60;

function parse_flashes(raw: string | undefined | null) {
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
      .map((entry) => ({
        message: String(entry.message ?? ""),
        category: String(entry.category ?? "warning"),
      }))
      .filter((entry) => entry.message.length > 0);
  } catch {
    return [];
  }
}

function serialize_flashes(messages: { message: string; category: string }[]): string {
  return btoa(JSON.stringify(messages.slice(-10)));
}

export async function POST() {
  const store = await cookies();
  store.delete(FLASH_COOKIE);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(FLASH_COOKIE, "", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}