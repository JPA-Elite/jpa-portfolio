import crypto from "node:crypto";
import { CompanyRoadmap } from "@/Models/CompanyRoadmap";
import type { ICompanyRoadmapRepository } from "@/Repositories/Interfaces/ICompanyRoadmapRepository";
import { NO_PROJECT_IMAGE, SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType, CLOUDINARY_HOST } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import { KEY_PROJECT_LOCALES } from "@/constants/portfolio_locales";
import { SeedService } from "@/Services/SeedService";
import type { MongoDocument } from "@/Repositories/BaseRepository";

type ActivityMeta = Record<string, any>;
type TextMap = Record<string, string>;
type ListMap = Record<string, string[]>;

const LOCALES = [...KEY_PROJECT_LOCALES];
const PLACEHOLDER = NO_PROJECT_IMAGE;

export class CompanyRoadmapService {
  readonly repository: ICompanyRoadmapRepository;

  constructor(repository: ICompanyRoadmapRepository) {
    this.repository = repository;
  }

  async get_company_roadmap_by_id(roadmap_id: string): Promise<MongoDocument | null> {
    return this.repository.get_company_roadmap_by_id(roadmap_id);
  }

  async get_paginated_company_roadmaps(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
    search_query = "",
    employment_type_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[CompanyRoadmap[], number]> {
    const [data, total] = await this.repository.get_paginated_company_roadmaps(
      page,
      per_page,
      order,
      search_query,
      employment_type_filter,
      is_active_filter,
    );
    return [data.map((item) => CompanyRoadmap.from_dict(item)), total];
  }

  async get_active_company_roadmaps(): Promise<CompanyRoadmap[]> {
    const rows = await this.repository.get_active_company_roadmaps();
    return rows.map((item) => CompanyRoadmap.from_dict(item));
  }

  async add_company_roadmap(
    data: MongoDocument & {
      cover_image_file?: File | null;
      activities_meta?: ActivityMeta[] | null;
      activity_files?: File[] | null;
    },
  ): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }

    data.highlights = this._normalize_highlights(data.highlights);
    data.role_title_i18n = this._normalize_i18n_text_map(data.role_title_i18n, data.role_title);
    data.definition_i18n = this._normalize_i18n_text_map(data.definition_i18n, data.definition);
    data.summary_i18n = this._normalize_i18n_text_map(data.summary_i18n, data.summary);
    data.highlights_i18n = this._normalize_i18n_highlights_map(data.highlights_i18n, data.highlights);
    data.accent_color = this._normalize_accent_color(data.accent_color);

    let cover_image_url: string | null = null;
    let uploaded_activity_urls: string[] = [];

    try {
      const cover_file = data.cover_image_file ?? null;
      delete data.cover_image_file;

      if (cover_file) {
        cover_image_url = await this._upload_image_file(cover_file);
      }

      const activities_meta = (data.activities_meta as ActivityMeta[]) ?? [];
      delete data.activities_meta;
      const activity_files = (data.activity_files as File[]) ?? [];
      delete data.activity_files;

      const activities = await this._build_activities(activities_meta, activity_files);
      uploaded_activity_urls = activities
        .map((activity) => activity.image_url)
        .filter(Boolean) as string[];

      data.cover_image_url = cover_image_url;
      data.activities = activities;

      const roadmap = CompanyRoadmap.from_dict(data);
      return this.repository.add_company_roadmap(roadmap);
    } catch (error) {
      await this._cleanup_image_url(cover_image_url);
      for (const url of uploaded_activity_urls) {
        await this._cleanup_image_url(url);
      }
      throw error;
    }
  }

  async update_company_roadmap(
    roadmap_id: string,
    data: MongoDocument & {
      cover_image_file?: File | null;
      activities_meta?: ActivityMeta[] | null;
      activity_files?: File[] | null;
    },
  ): Promise<boolean> {
    const existing = await this.get_company_roadmap_by_id(roadmap_id);
    if (!existing) {
      return false;
    }

    const update_data: MongoDocument = {
      id: existing.id || crypto.randomUUID(),
      company_name: data.company_name || existing.company_name || "",
      role_title: data.role_title || existing.role_title || "",
      period: data.period || existing.period || "",
      employment_type: data.employment_type || existing.employment_type || "experience",
      location: data.location !== undefined && data.location !== null ? data.location : existing.location ?? "",
      role_title_i18n: this._merge_i18n_text_map(
        existing.role_title_i18n,
        data.role_title_i18n,
        data.role_title,
        existing.role_title ?? "",
      ),
      definition:
        data.definition !== undefined && data.definition !== null ? data.definition : existing.definition ?? "",
      definition_i18n: this._merge_i18n_text_map(
        existing.definition_i18n,
        data.definition_i18n,
        data.definition,
        existing.definition ?? "",
      ),
      summary: data.summary !== undefined && data.summary !== null ? data.summary : existing.summary ?? "",
      summary_i18n: this._merge_i18n_text_map(
        existing.summary_i18n,
        data.summary_i18n,
        data.summary,
        existing.summary ?? "",
      ),
      highlights:
        data.highlights !== undefined && data.highlights !== null
          ? this._normalize_highlights(data.highlights)
          : this._normalize_highlights(existing.highlights ?? []),
      highlights_i18n: this._merge_i18n_highlights_map(
        existing.highlights_i18n,
        data.highlights_i18n,
        data.highlights,
        existing.highlights ?? [],
      ),
      accent_color: this._normalize_accent_color(
        data.accent_color !== undefined && data.accent_color !== null
          ? data.accent_color
          : existing.accent_color,
      ),
      sort_order:
        data.sort_order !== undefined && data.sort_order !== null ? data.sort_order : existing.sort_order ?? 0,
      is_active:
        data.is_active !== undefined && data.is_active !== null ? data.is_active : existing.is_active ?? true,
    };

    let new_cover_image_url: string | null = null;
    let uploaded_activity_urls: string[] = [];

    try {
      const cover_file = data.cover_image_file ?? null;
      delete data.cover_image_file;

      const current_cover = existing.cover_image_url;
      if (cover_file) {
        new_cover_image_url = await this._upload_image_file(cover_file);
        update_data.cover_image_url = new_cover_image_url;
        await this._cleanup_image_url(current_cover);
      } else {
        update_data.cover_image_url = current_cover;
      }

      const activities_meta = data.activities_meta;
      delete data.activities_meta;

      if (activities_meta === undefined || activities_meta === null) {
        update_data.activities = existing.activities ?? [];
      } else {
        const activity_files = (data.activity_files as File[]) ?? [];
        delete data.activity_files;

        const [activities, activity_uploaded] = await this._build_activities_for_update(
          activities_meta as ActivityMeta[],
          activity_files,
          existing.activities ?? [],
        );
        update_data.activities = activities;
        uploaded_activity_urls = activity_uploaded;
      }

      const roadmap = CompanyRoadmap.from_dict(update_data);
      return this.repository.update_company_roadmap(roadmap_id, roadmap);
    } catch (error) {
      await this._cleanup_image_url(new_cover_image_url);
      for (const url of uploaded_activity_urls) {
        await this._cleanup_image_url(url);
      }
      throw error;
    }
  }

  async delete_company_roadmap(roadmap_id: string): Promise<boolean> {
    const existing = await this.get_company_roadmap_by_id(roadmap_id);
    if (!existing) {
      return false;
    }

    await this._cleanup_image_url(existing.cover_image_url);
    for (const activity of existing.activities ?? []) {
      await this._cleanup_image_url((activity ?? {}).image_url);
    }

    return this.repository.delete_company_roadmap(roadmap_id);
  }

  async seed_default_company_roadmaps_if_empty(): Promise<number> {
    return SeedService.ensure_seeded(
      () => this.repository.count_company_roadmaps(),
      () => this._seed_default_company_roadmaps(),
    );
  }

  async _seed_default_company_roadmaps(): Promise<number> {
    const rows: MongoDocument[] = [
      {
        id: "cr-business-intern",
        company_name: "Municipality of Vallehermoso",
        role_title: "Business Intern",
        period: "2019 - 2020",
        employment_type: "Internship",
        location: "Vallehermoso, Negros Oriental",
        definition:
          "Foundational internship focused on practical office workflows, communication, and day-to-day business support tasks.",
        summary:
          "This role helped build discipline in documentation, coordination, and problem-solving in a real workplace setting.",
        highlights: [
          "Supported day-to-day office tasks and documentation workflows.",
          "Communicated with staff and learned formal workplace coordination.",
          "Built early experience in structured problem solving.",
        ],
        cover_image_url: PLACEHOLDER,
        activities: [
          {
            id: crypto.randomUUID(),
            sort_order: 0,
            image_url: PLACEHOLDER,
            title: "Office Support",
            caption: "Daily admin support and structured tasks.",
          },
          {
            id: crypto.randomUUID(),
            sort_order: 1,
            image_url: PLACEHOLDER,
            title: "Workflow Learning",
            caption: "Learning business process flow and communication.",
          },
        ],
        accent_color: "#22c55e",
        sort_order: 1,
        is_active: true,
      },
      {
        id: "cr-trustarc-intern",
        company_name: "TrustArc",
        role_title: "Software Development Intern",
        period: "2023",
        employment_type: "Internship",
        location: "Cebu City",
        definition:
          "Software internship centered on secure API work, app collaboration, and frontend integration in a professional development environment.",
        summary:
          "Focused on safer API requests and cross-functional engineering tasks while learning production development practices.",
        highlights: [
          "Helped implement safe and secure API requests.",
          "Worked with app and frontend teams on product tasks.",
          "Experienced enterprise development workflows and reviews.",
        ],
        cover_image_url: PLACEHOLDER,
        activities: [
          {
            id: crypto.randomUUID(),
            sort_order: 0,
            image_url: PLACEHOLDER,
            title: "API Tasks",
            caption: "Working on secure API request flows.",
          },
          {
            id: crypto.randomUUID(),
            sort_order: 1,
            image_url: PLACEHOLDER,
            title: "Team Collaboration",
            caption: "Collaborating across app and frontend tasks.",
          },
        ],
        accent_color: "#7c3aed",
        sort_order: 2,
        is_active: true,
      },
      {
        id: "cr-chronostep-intern",
        company_name: "Chronostep",
        role_title: "Software Development Intern",
        period: "2023",
        employment_type: "Internship",
        location: "Cebu City",
        definition:
          "Software internship focused on internal projects and building maintainable features using Laravel and Vue in a client-driven environment.",
        summary:
          "Contributed to internal systems while strengthening software architecture and implementation skills.",
        highlights: [
          "Developed internal projects for company use.",
          "Used Laravel and Vue for feature implementation.",
          "Learned team-based development and delivery pace.",
        ],
        cover_image_url: PLACEHOLDER,
        activities: [
          {
            id: crypto.randomUUID(),
            sort_order: 0,
            image_url: PLACEHOLDER,
            title: "Internal Projects",
            caption: "Building internal company tools and features.",
          },
          {
            id: crypto.randomUUID(),
            sort_order: 1,
            image_url: PLACEHOLDER,
            title: "Software Workflow",
            caption: "Laravel-based software implementation and testing.",
          },
        ],
        accent_color: "#f59e0b",
        sort_order: 3,
        is_active: true,
      },
      {
        id: "cr-chronostep-engineer",
        company_name: "Chronostep",
        role_title: "Software Engineer",
        period: "2024 - Present",
        employment_type: "Full-time",
        location: "Cebu City",
        definition:
          "Full-time software engineering role building diverse client-focused solutions across app, frontend, and integration requirements.",
        summary:
          "Expanded from internship work into production delivery, handling broader responsibilities and multi-technology solutions.",
        highlights: [
          "Delivered client-specific projects using diverse technologies.",
          "Worked across frontend, app, and integration tasks.",
          "Contributed to production-ready features and delivery timelines.",
        ],
        cover_image_url: PLACEHOLDER,
        activities: [
          {
            id: crypto.randomUUID(),
            sort_order: 0,
            image_url: PLACEHOLDER,
            title: "Client Delivery",
            caption: "Shipping features for client requirements.",
          },
          {
            id: crypto.randomUUID(),
            sort_order: 1,
            image_url: PLACEHOLDER,
            title: "Engineering Work",
            caption: "Multi-stack development and production support.",
          },
        ],
        accent_color: "#06b6d4",
        sort_order: 4,
        is_active: true,
      },
    ];

    await this.repository.add_many_company_roadmaps(
      rows.map((row) => CompanyRoadmap.from_dict(row)),
    );
    return rows.length;
  }

  async _build_activities(
    activities_meta: ActivityMeta[],
    activity_files: File[],
  ): Promise<Record<string, unknown>[]> {
    const activities: Record<string, unknown>[] = [];
    const filesByName = new Map<string, File>();
    for (const file of activity_files ?? []) {
      if (file) {
        filesByName.set(file.name, file);
      }
    }

    const entries = activities_meta ?? [];
    for (let index = 0; index < entries.length; index += 1) {
      const activity_meta = entries[index] ?? {};
      const image_field = activity_meta.image_field;
      if (!image_field) {
        continue;
      }

      const activity_file = filesByName.get(String(image_field)) ?? null;
      if (!activity_file) {
        continue;
      }

      const image_url = await this._upload_image_file(activity_file);
      activities.push({
        id: crypto.randomUUID(),
        sort_order: index,
        image_url,
        title: String(activity_meta.title ?? "").trim(),
        title_i18n: this._normalize_i18n_text_map(activity_meta.title_i18n, activity_meta.title),
        caption: String(activity_meta.caption ?? "").trim(),
        caption_i18n: this._normalize_i18n_text_map(activity_meta.caption_i18n, activity_meta.caption),
      });
    }

    return activities;
  }

  async _build_activities_for_update(
    activities_meta: ActivityMeta[],
    activity_files: File[],
    existing_activities: Record<string, any>[],
  ): Promise<[Record<string, unknown>[], string[]]> {
    const existing_list = existing_activities ?? [];
    const existing_by_id = new Map<string, Record<string, any>>();
    for (const item of existing_list) {
      const id = (item ?? {}).id;
      if (id) {
        existing_by_id.set(String(id), item);
      }
    }

    const filesByName = new Map<string, File>();
    for (const file of activity_files ?? []) {
      if (file) {
        filesByName.set(file.name, file);
      }
    }

    const activities: Record<string, unknown>[] = [];
    const uploaded_urls: string[] = [];
    const kept_urls = new Set<string>();
    const cleaned_urls = new Set<string>();

    const entries = activities_meta ?? [];
    for (let index = 0; index < entries.length; index += 1) {
      const activity_meta = entries[index] ?? {};
      const activity_id = String(activity_meta.id ?? "") || crypto.randomUUID();
      const previous = existing_by_id.get(activity_id) ?? {};
      const existing_image_url = activity_meta.existing_image_url || previous.image_url;

      const image_field = activity_meta.image_field;
      const activity_file = image_field ? filesByName.get(String(image_field)) ?? null : null;

      let image_url: string | null;

      if (activity_file) {
        image_url = await this._upload_image_file(activity_file);
        uploaded_urls.push(image_url);
        if (existing_image_url && existing_image_url !== image_url) {
          await this._cleanup_image_url(existing_image_url);
          cleaned_urls.add(existing_image_url);
        }
      } else {
        image_url = existing_image_url ?? null;
        if (image_url) {
          kept_urls.add(image_url);
        }
      }

      if (!image_url) {
        continue;
      }

      activities.push({
        id: activity_id,
        sort_order: index,
        image_url,
        title: String(activity_meta.title ?? previous.title ?? "").trim(),
        title_i18n: this._merge_i18n_text_map(
          previous.title_i18n,
          activity_meta.title_i18n,
          activity_meta.title,
          previous.title ?? "",
        ),
        caption: String(activity_meta.caption ?? previous.caption ?? "").trim(),
        caption_i18n: this._merge_i18n_text_map(
          previous.caption_i18n,
          activity_meta.caption_i18n,
          activity_meta.caption,
          previous.caption ?? "",
        ),
      });
    }

    for (const previous of existing_list) {
      const url = (previous ?? {}).image_url;
      if (!url) {
        continue;
      }
      const still_present = activities.some((activity) => activity.image_url === url);
      if (!still_present && !kept_urls.has(url) && !cleaned_urls.has(url)) {
        await this._cleanup_image_url(url);
      }
    }

    return [activities, uploaded_urls];
  }

  _normalize_highlights(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value.map((x) => String(x).trim()).filter(Boolean);
    }
    if (typeof value === "string") {
      return value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    }
    return [];
  }

  _normalize_accent_color(value: unknown): string {
    let color = String(value ?? "").trim();
    if (!color) {
      return "#2962ff";
    }
    if (!color.startsWith("#")) {
      color = `#${color}`;
    }
    if (color.length !== 4 && color.length !== 7) {
      return "#2962ff";
    }
    return color;
  }

  _normalize_i18n_text_map(value: unknown, fallback_en: unknown = ""): TextMap | null {
    const normalized: TextMap = {};
    for (const locale of LOCALES) {
      normalized[locale] = "";
    }
    const fallback_text = String(fallback_en ?? "").trim();

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      for (const locale of LOCALES) {
        normalized[locale] = String(record[locale] ?? "").trim();
      }
    } else if (typeof value === "string") {
      normalized.en = value.trim();
    }

    if (fallback_text && !normalized.en) {
      normalized.en = fallback_text;
    }

    return Object.values(normalized).some(Boolean) ? normalized : null;
  }

  _normalize_i18n_highlights_map(value: unknown, fallback_en: unknown = null): ListMap | null {
    const normalized: ListMap = {};
    for (const locale of LOCALES) {
      normalized[locale] = [];
    }

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      for (const locale of LOCALES) {
        normalized[locale] = this._normalize_highlights(record[locale]);
      }
    } else if (Array.isArray(value) || typeof value === "string") {
      normalized.en = this._normalize_highlights(value);
    }

    const fallback_list = this._normalize_highlights(fallback_en);
    if (fallback_list.length && !normalized.en.length) {
      normalized.en = fallback_list;
    }

    return Object.values(normalized).some((items) => items.length) ? normalized : null;
  }

  _merge_i18n_text_map(
    existing_map: unknown,
    incoming_map: unknown,
    incoming_en_value: unknown = null,
    existing_en_value: unknown = "",
  ): TextMap | null {
    const base: TextMap =
      this._normalize_i18n_text_map(existing_map, existing_en_value) ??
      Object.fromEntries(LOCALES.map((locale) => [locale, ""]));

    const next_map = this._normalize_i18n_text_map(incoming_map, incoming_en_value);

    if (!next_map) {
      if (incoming_en_value !== null && incoming_en_value !== undefined) {
        base.en = String(incoming_en_value ?? "").trim();
      }
      return Object.values(base).some(Boolean) ? base : null;
    }

    const merged: TextMap = { ...base };
    for (const locale of LOCALES) {
      if (locale in next_map) {
        merged[locale] = next_map[locale] ?? "";
      }
    }

    if (incoming_en_value !== null && incoming_en_value !== undefined) {
      merged.en = String(incoming_en_value ?? "").trim();
    }

    return Object.values(merged).some(Boolean) ? merged : null;
  }

  _merge_i18n_highlights_map(
    existing_map: unknown,
    incoming_map: unknown,
    incoming_en_value: unknown = null,
    existing_en_value: unknown = null,
  ): ListMap | null {
    const base: ListMap =
      this._normalize_i18n_highlights_map(existing_map, existing_en_value) ??
      Object.fromEntries(LOCALES.map((locale) => [locale, [] as string[]]));

    const next_map = this._normalize_i18n_highlights_map(incoming_map, incoming_en_value);

    if (!next_map) {
      if (incoming_en_value !== null && incoming_en_value !== undefined) {
        base.en = this._normalize_highlights(incoming_en_value);
      }
      return Object.values(base).some((items) => items.length) ? base : null;
    }

    const merged: ListMap = {};
    for (const locale of LOCALES) {
      merged[locale] = [...(base[locale] ?? [])];
    }
    for (const locale of LOCALES) {
      if (locale in next_map) {
        merged[locale] = this._normalize_highlights(next_map[locale]);
      }
    }

    if (incoming_en_value !== null && incoming_en_value !== undefined) {
      merged.en = this._normalize_highlights(incoming_en_value);
    }

    return Object.values(merged).some((items) => items.length) ? merged : null;
  }

  async _upload_image_file(image_file: File): Promise<string> {
    const buffer = Buffer.from(await image_file.arrayBuffer());
    const url = await upload_file_to_cloudinary(buffer, {
      resource_type: CloudinaryResourceType.IMAGE,
      folder: CloudinaryFolders.ROADMAP,
      filename: image_file.name,
    });
    return url ?? "";
  }

  async _cleanup_image_url(url: unknown): Promise<void> {
    if (!url || !String(url).includes(CLOUDINARY_HOST)) {
      return;
    }
    await cleanup_uploaded_files(null, String(url));
  }
}
