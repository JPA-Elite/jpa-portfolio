export function sanitize_filename(name: string): string {
  return String(name ?? "").replace(/[\\/*?:"<>|;,]/g, "");
}

export function ascii_fallback(name: string): string {
  const normalized = String(name ?? "").normalize("NFKD");
  let ascii = normalized.replace(/[^\x00-\x7F]/g, "");
  ascii = ascii.replace(/[\\/*?:"<>|]/g, "");
  ascii = ascii.replace(/\s+/g, " ").trim();
  return ascii || "download";
}

export function safe_filename_parts(
  raw_title: string,
  raw_artist: string,
  ext = "mp3",
): [string, string] {
  const combined = `${raw_title} - ${raw_artist}`.trim();
  const fallback = ascii_fallback(combined);
  const utf8_quoted = encodeURIComponent(combined);
  return [fallback, utf8_quoted];
}
