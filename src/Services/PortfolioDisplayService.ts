import { gettext } from "@/core/getText";
import { KEY_PROJECT_LOCALES } from "@/constants/portfolio_locales";
import {
  locale_key,
  localized_value_from_map,
  merge_seed_localized_map,
  type TextMap,
} from "@/core/i18n";

export function localized_roadmap_employment_type(
  value: unknown,
  gettext_fn: ((msgid: string) => string) | null = null,
): string {
  const text = String(value ?? "").trim();
  if (!text) {
    return "";
  }
  const translate = gettext_fn ?? gettext;
  const normalized = text.toLowerCase().replace(/_/g, "-").replace(/ /g, "-");

  const label_map: Record<string, string> = {
    internship: translate("Career_Roadmap_Employment_Internship"),
    "full-time": translate("Career_Roadmap_Employment_Full_Time"),
    contract: translate("Career_Roadmap_Employment_Contract"),
    freelance: translate("Career_Roadmap_Employment_Freelance"),
    experience: translate("Career_Roadmap_Employment_Experience"),
  };

  return label_map[normalized] ?? text;
}

export function resolve_project_stack_display(
  stack_value: unknown,
  locale_value: unknown,
  seed_stack_map?: unknown,
): string {
  const locale = locale_key(locale_value);

  if (stack_value && typeof stack_value === "object" && !Array.isArray(stack_value)) {
    const stack_map = merge_seed_localized_map(stack_value, seed_stack_map);
    return localized_value_from_map(stack_map, locale, "");
  }

  const stack_text = String(stack_value ?? "").trim();

  if (seed_stack_map && typeof seed_stack_map === "object") {
    const seedRecord = seed_stack_map as Record<string, unknown>;
    const normalizedSeed: TextMap = {};
    for (const key of KEY_PROJECT_LOCALES) {
      normalizedSeed[key] = String(seedRecord[key] ?? "").trim();
    }
    const english_seed = normalizedSeed.en ?? "";
    if (!stack_text || stack_text === english_seed) {
      return normalizedSeed[locale] || normalizedSeed.en || stack_text;
    }
  }

  return stack_text;
}

export type BuiltAppSnapshot = {
  id: unknown;
  image_url: unknown;
  sort_order: unknown;
};

export function resolve_built_app_display(
  app_dict: Record<string, any>,
  locale_value?: unknown,
): Record<string, any> {
  const locale = locale_key(locale_value ?? "en");

  const name_map = (app_dict.name as Record<string, any>) ?? {};
  const short_map = (app_dict.short_description as Record<string, any>) ?? {};
  const full_map = (app_dict.full_description as Record<string, any>) ?? {};

  const paragraphsRaw = full_map[locale] ?? full_map.en ?? [];
  const paragraphs = Array.isArray(paragraphsRaw) ? paragraphsRaw : [];

  const snapshots: BuiltAppSnapshot[] = (app_dict.snapshots ?? [])
    .map((snapshot: unknown, index: number) => {
      const record = (snapshot ?? {}) as Record<string, any>;
      if (!record || typeof record !== "object" || !record.image_url) {
        return null;
      }
      return {
        id: record.id ?? null,
        image_url: record.image_url,
        sort_order: record.sort_order ?? index,
      };
    })
    .filter(Boolean) as BuiltAppSnapshot[];

  return {
    ...app_dict,
    name: String(name_map[locale] ?? name_map.en ?? "").trim(),
    short_description: String(short_map[locale] ?? short_map.en ?? "").trim(),
    full_description: paragraphs.map((p: unknown) => String(p).trim()).filter(Boolean),
    snapshots,
  };
}
