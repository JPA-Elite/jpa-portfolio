import { KEY_PROJECT_LOCALES, type KeyProjectLocale } from "@/constants/portfolio_locales";

export type TextMap = Record<string, string>;
export type ListMap = Record<string, string[]>;

export function locale_key(locale_value: unknown): KeyProjectLocale {
  const locale_str = String(locale_value ?? "en");
  if (locale_str.startsWith("fil")) {
    return "fil_PH";
  }
  if (locale_str.startsWith("ceb")) {
    return "ceb";
  }
  if (locale_str.startsWith("fr")) {
    return "fr";
  }
  return "en";
}

function emptyMap(): TextMap {
  return { en: "", ceb: "", fil_PH: "", fr: "" };
}

function emptyListMap(): ListMap {
  return { en: [], ceb: [], fil_PH: [], fr: [] };
}

export function normalized_text_map(value: unknown): TextMap {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const result: TextMap = {};
    for (const locale of KEY_PROJECT_LOCALES) {
      result[locale] = String(record[locale] ?? "").trim();
    }
    return result;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (text) {
      return { en: text, ceb: "", fil_PH: "", fr: "" };
    }
  }
  return emptyMap();
}

export function merge_seed_localized_map(value: unknown, seed_map?: unknown): TextMap {
  const base = normalized_text_map(value);
  if (!seed_map || typeof seed_map !== "object") {
    return base;
  }
  const seedRecord = seed_map as Record<string, unknown>;
  const seed: TextMap = {};
  for (const locale of KEY_PROJECT_LOCALES) {
    seed[locale] = String(seedRecord[locale] ?? "").trim();
  }

  const english_value = (base.en || "").trim();
  const merged: TextMap = { ...base };

  for (const locale of KEY_PROJECT_LOCALES) {
    const current = (merged[locale] || "").trim();
    const seed_value = (seed[locale] || "").trim();
    if (!current && seed_value) {
      merged[locale] = seed_value;
      continue;
    }
    if (locale !== "en" && seed_value && english_value && current === english_value) {
      merged[locale] = seed_value;
    }
  }

  if (!merged.en && seed.en) {
    merged.en = seed.en;
  }

  return merged;
}

export function localized_value_from_map(
  value_map: TextMap | Record<string, unknown>,
  locale_value: unknown,
  default_value = "",
): string {
  const locale = locale_key(locale_value);
  const map = value_map as Record<string, unknown>;
  return (
    String(map[locale] ?? "").trim() ||
    String(map.en ?? "").trim() ||
    default_value
  );
}

export function normalized_list_map(value: unknown): ListMap {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const normalized: ListMap = {};
    for (const locale of KEY_PROJECT_LOCALES) {
      const locale_value = record[locale];
      if (Array.isArray(locale_value)) {
        normalized[locale] = locale_value.map((x) => String(x).trim()).filter(Boolean);
      } else if (typeof locale_value === "string") {
        normalized[locale] = locale_value
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
      } else {
        normalized[locale] = [];
      }
    }
    return normalized;
  }

  if (Array.isArray(value)) {
    return {
      en: value.map((x) => String(x).trim()).filter(Boolean),
      ceb: [],
      fil_PH: [],
      fr: [],
    };
  }

  if (typeof value === "string") {
    return {
      en: value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      ceb: [],
      fil_PH: [],
      fr: [],
    };
  }

  return emptyListMap();
}

export function merge_seed_localized_list_map(value: unknown, seed_map?: unknown): ListMap {
  const base = normalized_list_map(value);
  if (!seed_map) {
    return base;
  }

  const seedRecord =
    seed_map && typeof seed_map === "object" ? (seed_map as Record<string, unknown>) : {};
  const normalized_seed: ListMap = {};
  for (const locale of KEY_PROJECT_LOCALES) {
    const seed_value = seedRecord[locale] ?? [];
    if (Array.isArray(seed_value)) {
      normalized_seed[locale] = seed_value.map((x) => String(x).trim()).filter(Boolean);
    } else if (typeof seed_value === "string") {
      normalized_seed[locale] = seed_value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } else {
      normalized_seed[locale] = [];
    }
  }

  const merged: ListMap = {};
  for (const locale of KEY_PROJECT_LOCALES) {
    merged[locale] = [...(base[locale] ?? [])];
  }

  const english_value = merged.en ?? [];

  for (const locale of KEY_PROJECT_LOCALES) {
    const current = merged[locale] ?? [];
    const seed_value = normalized_seed[locale] ?? [];
    if (!current.length && seed_value.length) {
      merged[locale] = seed_value;
      continue;
    }
    if (
      locale !== "en" &&
      seed_value.length &&
      english_value.length &&
      arraysEqual(current, english_value)
    ) {
      merged[locale] = seed_value;
    }
  }

  if (!(merged.en ?? []).length && (normalized_seed.en ?? []).length) {
    merged.en = normalized_seed.en;
  }

  return merged;
}

export function localized_list_from_map(
  value_map: ListMap | Record<string, unknown>,
  locale_value: unknown,
): string[] {
  const locale = locale_key(locale_value);
  const map = value_map as Record<string, unknown>;
  const selectedRaw = map[locale] ?? map.en ?? [];
  const selected = Array.isArray(selectedRaw) ? selectedRaw : [];
  return selected.map((x) => String(x).trim()).filter(Boolean);
}

export function same_text_map(text: unknown): TextMap {
  const cleaned = String(text ?? "").trim();
  const result: TextMap = {};
  for (const locale of KEY_PROJECT_LOCALES) {
    result[locale] = cleaned;
  }
  return result;
}

export function same_list_map(items: unknown): ListMap {
  const cleaned = (Array.isArray(items) ? items : [])
    .map((x) => String(x).trim())
    .filter(Boolean);
  const result: ListMap = {};
  for (const locale of KEY_PROJECT_LOCALES) {
    result[locale] = [...cleaned];
  }
  return result;
}

export function get_i18n_text_map(
  source: Record<string, unknown>,
  field_name: string,
  fr_field_name?: string,
): TextMap {
  const get = (key: string): string => String(source?.[key] ?? "").trim();
  return {
    en: get(field_name),
    ceb: get(`${field_name}_ceb`),
    fil_PH: get(`${field_name}_fil`),
    fr: fr_field_name !== undefined ? get(fr_field_name) : get(`${field_name}_fr`),
  };
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((value, index) => value === b[index]);
}
