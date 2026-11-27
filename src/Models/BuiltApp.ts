import { numericId, stringId } from "@/utils/mongo";

export const TECHNOLOGY_KEYS = [
  "engine",
  "language",
  "framework",
  "backend",
  "database",
  "storage",
  "platform",
  "tooling",
  "custom",
] as const;

export const TECHNOLOGY_MAX_ROWS = 20;
export const TECHNOLOGY_LABEL_MAX_LENGTH = 40;
export const TECHNOLOGY_VALUE_MAX_LENGTH = 80;
export const TECHNOLOGY_ICON_MAX_LENGTH = 60;

export type TechnologyEntry = {
  key: string;
  label: string;
  icon: string;
  value: string;
};

export function normalize_technologies(value: unknown): TechnologyEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const items: TechnologyEntry[] = [];

  for (const entry of value) {
    let key: string;
    let label = "";
    let icon = "";
    let text: string;

    if (typeof entry === "string") {
      key = "custom";
      text = entry.trim();
    } else if (entry && typeof entry === "object") {
      const record = entry as Record<string, unknown>;
      key = String(record.key || "custom").trim().toLowerCase();
      if (!(TECHNOLOGY_KEYS as readonly string[]).includes(key)) {
        key = "custom";
      }
      label = String(record.label || "").trim().slice(0, TECHNOLOGY_LABEL_MAX_LENGTH);
      icon = String(record.icon || "").trim().slice(0, TECHNOLOGY_ICON_MAX_LENGTH);
      if (key !== "custom") {
        label = "";
        icon = "";
      }
      text = String(record.value || "").trim();
    } else {
      continue;
    }

    text = text.slice(0, TECHNOLOGY_VALUE_MAX_LENGTH);
    if (!text) {
      continue;
    }

    items.push({ key, label, icon, value: text });

    if (items.length >= TECHNOLOGY_MAX_ROWS) {
      break;
    }
  }

  return items;
}

export class BuiltApp {
  _id: string | null;
  id: unknown;
  slug: string;
  platform: string;
  version: string;
  icon: string;
  icon_image_url: string;
  name: Record<string, string>;
  short_description: Record<string, string>;
  full_description: Record<string, string>;
  snapshots: unknown[];
  technologies: TechnologyEntry[];
  download_url: string;
  sort_order: number;
  is_active: boolean;

  constructor(params: {
    id?: unknown;
    slug?: string;
    platform?: string;
    version?: string;
    icon?: string;
    icon_image_url?: string;
    name?: Record<string, string>;
    short_description?: Record<string, string>;
    full_description?: Record<string, string>;
    snapshots?: unknown[];
    technologies?: unknown;
    download_url?: string;
    sort_order?: number;
    is_active?: boolean;
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = numericId(params.id);
    this.slug = params.slug || "";
    this.platform = params.platform || "Mobile";
    this.version = params.version || "";
    this.icon = params.icon || "apps-outline";
    this.icon_image_url = params.icon_image_url || "";
    this.name = (params.name as Record<string, string>) || {};
    this.short_description = (params.short_description as Record<string, string>) || {};
    this.full_description = (params.full_description as Record<string, string>) || {};
    this.snapshots = params.snapshots || [];
    this.technologies = normalize_technologies(params.technologies);
    this.download_url = params.download_url || "";
    this.sort_order = Number(params.sort_order || 0);
    this.is_active = Boolean(params.is_active ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      slug: this.slug,
      platform: this.platform,
      version: this.version,
      icon: this.icon,
      icon_image_url: this.icon_image_url,
      name: this.name,
      short_description: this.short_description,
      full_description: this.full_description,
      snapshots: this.snapshots,
      technologies: this.technologies,
      download_url: this.download_url,
      sort_order: this.sort_order,
      is_active: this.is_active,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): BuiltApp {
    const source = data ?? {};
    return new BuiltApp({
      _id: source._id,
      id: source.id,
      slug: source.slug ?? "",
      platform: source.platform ?? "Mobile",
      version: source.version ?? "",
      icon: source.icon ?? "apps-outline",
      icon_image_url: source.icon_image_url ?? "",
      name: source.name ?? {},
      short_description: source.short_description ?? {},
      full_description: source.full_description ?? {},
      snapshots: source.snapshots ?? [],
      technologies: source.technologies ?? [],
      download_url: source.download_url ?? "",
      sort_order: source.sort_order ?? 0,
      is_active: source.is_active ?? true,
    });
  }
}
