import { stringId } from "@/utils/mongo";

export class CompanyRoadmap {
  _id: string | null;
  id: unknown;
  company_name: string;
  role_title: string;
  period: string;
  employment_type: string;
  location: string;
  role_title_i18n: Record<string, string> | null;
  definition: string;
  definition_i18n: Record<string, string> | null;
  summary: string;
  summary_i18n: Record<string, string> | null;
  highlights: string[];
  highlights_i18n: Record<string, string[]> | null;
  cover_image_url: unknown;
  activities: unknown[];
  accent_color: string;
  sort_order: number;
  is_active: boolean;

  constructor(params: {
    id?: unknown;
    company_name?: string;
    role_title?: string;
    period?: string;
    employment_type?: string;
    location?: string;
    role_title_i18n?: unknown;
    definition?: string;
    definition_i18n?: unknown;
    summary?: string;
    summary_i18n?: unknown;
    highlights?: unknown[];
    highlights_i18n?: unknown;
    cover_image_url?: unknown;
    activities?: unknown[];
    accent_color?: string;
    sort_order?: number;
    is_active?: boolean;
    _id?: unknown;
  }) {
    this._id = stringId(params._id);
    this.id = params.id ?? null;
    this.company_name = params.company_name || "";
    this.role_title = params.role_title || "";
    this.period = params.period || "";
    this.employment_type = params.employment_type || "experience";
    this.location = params.location || "";
    this.role_title_i18n = isPlainObject(params.role_title_i18n) ? params.role_title_i18n : null;
    this.definition = params.definition || "";
    this.definition_i18n = isPlainObject(params.definition_i18n) ? params.definition_i18n : null;
    this.summary = params.summary || "";
    this.summary_i18n = isPlainObject(params.summary_i18n) ? params.summary_i18n : null;
    this.highlights = (params.highlights || []).map((item) => String(item).trim()).filter(Boolean);
    this.highlights_i18n = isPlainObject(params.highlights_i18n) ? params.highlights_i18n : null;
    this.cover_image_url = params.cover_image_url ?? null;
    this.activities = params.activities || [];
    this.accent_color = params.accent_color || "#2962ff";
    this.sort_order = Number(params.sort_order || 0);
    this.is_active = Boolean(params.is_active ?? true);
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      id: this.id,
      company_name: this.company_name,
      role_title: this.role_title,
      period: this.period,
      employment_type: this.employment_type,
      location: this.location,
      role_title_i18n: this.role_title_i18n,
      definition: this.definition,
      definition_i18n: this.definition_i18n,
      summary: this.summary,
      summary_i18n: this.summary_i18n,
      highlights: this.highlights,
      highlights_i18n: this.highlights_i18n,
      cover_image_url: this.cover_image_url,
      activities: this.activities,
      accent_color: this.accent_color,
      sort_order: this.sort_order,
      is_active: this.is_active,
    };

    if (this._id !== null) {
      data._id = String(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): CompanyRoadmap {
    const source = data ?? {};
    return new CompanyRoadmap({
      _id: source._id,
      id: source.id,
      company_name: source.company_name ?? "",
      role_title: source.role_title ?? "",
      period: source.period ?? "",
      employment_type: source.employment_type ?? "experience",
      location: source.location ?? "",
      role_title_i18n: source.role_title_i18n,
      definition: source.definition ?? "",
      definition_i18n: source.definition_i18n,
      summary: source.summary ?? "",
      summary_i18n: source.summary_i18n,
      highlights: source.highlights ?? [],
      highlights_i18n: source.highlights_i18n,
      cover_image_url: source.cover_image_url,
      activities: source.activities ?? [],
      accent_color: source.accent_color ?? "#2962ff",
      sort_order: source.sort_order ?? 0,
      is_active: source.is_active ?? true,
    });
  }
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
