const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_CHARS = /^[0-9a-fA-F:.]+$/;

function ipv4_parts(value: string): number[] | null {
  const match = IPV4_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const parts: number[] = [];
  for (const raw of match.slice(1)) {
    if (raw.length > 1 && raw.startsWith("0")) {
      return null;
    }
    const part = Number.parseInt(raw, 10);
    if (part < 0 || part > 255) {
      return null;
    }
    parts.push(part);
  }
  return parts;
}

function ipv6_groups_valid(groups: string[]): boolean {
  return groups.every((group) => /^[0-9a-fA-F]{1,4}$/.test(group));
}

function is_ipv6(value: string): boolean {
  if (!value.includes(":") || !IPV6_CHARS.test(value)) {
    return false;
  }
  const compressed = value.split("::");
  if (compressed.length > 2) {
    return false;
  }

  const head = compressed[0] ? compressed[0].split(":") : [];
  const tail = compressed.length === 2 && compressed[1] ? compressed[1].split(":") : [];
  const groups = [...head, ...tail];

  let has_ipv4_tail = false;
  if (groups.length > 0 && groups[groups.length - 1].includes(".")) {
    const ipv4 = ipv4_parts(groups[groups.length - 1]);
    if (!ipv4) {
      return false;
    }
    groups.pop();
    has_ipv4_tail = true;
  }

  if (!ipv6_groups_valid(groups)) {
    return false;
  }

  const required = has_ipv4_tail ? 6 : 8;
  if (compressed.length === 2) {
    return groups.length < required;
  }
  return groups.length === required;
}

export function ip_family(value: string): 4 | 6 | 0 {
  if (ipv4_parts(value)) {
    return 4;
  }
  if (is_ipv6(value)) {
    return 6;
  }
  return 0;
}

function ipv4_is_global(address: string): boolean {
  const parts = ipv4_parts(address);
  if (!parts) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) {
    return false;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return false;
  }
  if (a === 192 && b === 168) {
    return false;
  }
  if (a === 169 && b === 254) {
    return false;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return false;
  }
  if (a >= 224) {
    return false;
  }
  return true;
}

function ipv6_is_global(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === "::1" || normalized === "::") {
    return false;
  }
  if (normalized.startsWith("fe80") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return false;
  }
  if (normalized.startsWith("::ffff:")) {
    return ipv4_is_global(normalized.slice("::ffff:".length));
  }
  return true;
}

export function ip_address_parse(value: string): boolean | null {
  const family = ip_family(value);
  if (family === 4) {
    return ipv4_is_global(value);
  }
  if (family === 6) {
    return ipv6_is_global(value);
  }
  return null;
}
