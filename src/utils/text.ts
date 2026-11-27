export function escapeRegex(value: string): string {
  return String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function splitIpList(value: string | null | undefined): string[] {
  return String(value ?? "")
    .replace(/,/g, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function ipBoundaryRegex(ip: string): string {
  return `(^|[,\\s]+)${escapeRegex(ip)}([,\\s]+|$)`;
}
