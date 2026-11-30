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

export async function GET() {
  const store = await cookies();
  const raw = store.get(FLASH_COOKIE)?.value;
  const flashes = parse_flashes(raw);
  return new Response(JSON.stringify(flashes), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
    },
  });
}