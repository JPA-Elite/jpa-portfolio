export function localized_text(
  value: unknown,
  locale: string,
  fallback = "",
): string {
  if (typeof value === "string") {
    return value.trim() || fallback;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const current = record[locale];
    if (typeof current === "string" && current.trim()) {
      return current;
    }
    const english = record.en;
    if (typeof english === "string" && english.trim()) {
      return english;
    }
  }
  return fallback;
}

export function truncate_text(text: unknown, length = 120): string {
  const value = String(text ?? "");
  if (value.length > length) {
    return `${value.slice(0, length)} ...`;
  }
  return value;
}
