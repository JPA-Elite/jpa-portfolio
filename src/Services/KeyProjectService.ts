import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IKeyProjectRepository } from "@/Repositories/Interfaces/IKeyProjectRepository";
import { KeyProject } from "@/Models/KeyProject";
import { SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType, CLOUDINARY_HOST } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import { SeedService } from "@/Services/SeedService";
import { normalized_text_map, same_text_map } from "@/core/i18n";
import type { MongoDocument } from "@/Repositories/BaseRepository";

type SlideMeta = Record<string, any>;

function sameText(text: string): Record<string, string> {
  return { en: text, ceb: text, fr: text, fil_PH: text };
}

export class KeyProjectService {
  readonly repository: IKeyProjectRepository;

  constructor(repository: IKeyProjectRepository) {
    this.repository = repository;
  }

  async get_key_project_by_id(project_id: string): Promise<MongoDocument | null> {
    return this.repository.get_key_project_by_id(project_id);
  }

  async get_paginated_key_projects(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
    search_query = "",
    status_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[KeyProject[], number]> {
    const [data, total] = await this.repository.get_paginated_key_projects(
      page,
      per_page,
      order,
      search_query,
      status_filter,
      is_active_filter,
    );
    return [data.map((item) => KeyProject.from_dict(item)), total];
  }

  async get_active_key_projects(): Promise<KeyProject[]> {
    const rows = await this.repository.get_active_key_projects();
    return rows.map((item) => KeyProject.from_dict(item));
  }

  async add_key_project(
    data: MongoDocument & {
      image_file?: File | null;
      slide_files?: File[] | null;
      slides_meta?: SlideMeta[] | null;
    },
  ): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }

    let image_url: string | null = null;
    let uploaded_slide_urls: string[] = [];

    try {
      const image_file = data.image_file ?? null;
      delete data.image_file;

      if (image_file) {
        image_url = await this._upload_image_file(image_file);
      }

      const slides_meta = (data.slides_meta as SlideMeta[]) ?? [];
      delete data.slides_meta;
      const slide_files = (data.slide_files as File[]) ?? [];
      delete data.slide_files;

      const slides = await this._build_additional_slides(slides_meta, slide_files);
      uploaded_slide_urls = slides
        .map((slide) => slide.image_url)
        .filter(Boolean) as string[];

      data.image_url = image_url;
      data.slides = slides;

      const key_project = KeyProject.from_dict(data);
      return this.repository.add_key_project(key_project);
    } catch (error) {
      await this._cleanup_image_url(image_url);
      for (const slide_url of uploaded_slide_urls) {
        await this._cleanup_image_url(slide_url);
      }
      throw error;
    }
  }

  async update_key_project(
    project_id: string,
    data: MongoDocument & {
      image_file?: File | null;
      slide_files?: File[] | null;
      slides_meta?: SlideMeta[] | null;
    },
  ): Promise<boolean> {
    const existing = await this.get_key_project_by_id(project_id);
    if (!existing) {
      return false;
    }

    const update_data: MongoDocument = {
      title: data.title || existing.title || {},
      description: data.description || existing.description || {},
      stack: data.stack !== undefined && data.stack !== null ? data.stack : existing.stack ?? "",
      status: data.status || existing.status || "shipped",
      demo_url:
        data.demo_url !== undefined && data.demo_url !== null ? data.demo_url : existing.demo_url ?? "",
      repo_url:
        data.repo_url !== undefined && data.repo_url !== null ? data.repo_url : existing.repo_url ?? "",
      sort_order:
        data.sort_order !== undefined && data.sort_order !== null ? data.sort_order : existing.sort_order ?? 0,
      is_active:
        data.is_active !== undefined && data.is_active !== null ? data.is_active : existing.is_active ?? true,
      id: existing.id || crypto.randomUUID(),
    };

    let new_cover_image_url: string | null = null;
    let uploaded_slide_urls: string[] = [];

    try {
      const image_file = data.image_file ?? null;
      delete data.image_file;

      const current_cover = existing.image_url;
      if (image_file) {
        new_cover_image_url = await this._upload_image_file(image_file);
        update_data.image_url = new_cover_image_url;
        await this._cleanup_image_url(current_cover);
      } else {
        update_data.image_url = current_cover;
      }

      const slides_meta = data.slides_meta;
      delete data.slides_meta;

      if (slides_meta === undefined || slides_meta === null) {
        update_data.slides = existing.slides ?? [];
      } else {
        const slide_files = (data.slide_files as File[]) ?? [];
        delete data.slide_files;

        const [slides, slide_uploaded] = await this._build_additional_slides_for_update(
          slides_meta as SlideMeta[],
          slide_files,
          existing.slides ?? [],
        );
        update_data.slides = slides;
        uploaded_slide_urls = slide_uploaded;
      }

      const key_project = KeyProject.from_dict(update_data);
      return this.repository.update_key_project(project_id, key_project);
    } catch (error) {
      await this._cleanup_image_url(new_cover_image_url);
      for (const slide_url of uploaded_slide_urls) {
        await this._cleanup_image_url(slide_url);
      }
      throw error;
    }
  }

  async delete_key_project(project_id: string): Promise<boolean> {
    const existing = await this.get_key_project_by_id(project_id);
    if (!existing) {
      return false;
    }

    await this._cleanup_image_url(existing.image_url);
    for (const slide of existing.slides ?? []) {
      await this._cleanup_image_url((slide ?? {}).image_url);
    }
    return this.repository.delete_key_project(project_id);
  }

  async seed_default_projects_if_empty(): Promise<number> {
    return SeedService.ensure_seeded(
      () => this.repository.count_key_projects(),
      () => this._seed_default_projects(),
    );
  }

  async _seed_default_projects(): Promise<number> {
    const defaults = this._default_project_seed_data();
    const seeded: KeyProject[] = [];

    for (const row of defaults) {
      let image_url = row.image_url;
      const local_image_name = row.local_image_name;
      delete row.local_image_name;

      if (local_image_name) {
        const local_path = path.resolve(process.cwd(), "public", "static", "images", local_image_name);
        if (fs.existsSync(local_path)) {
          image_url = `/static/images/${local_image_name}`;
          try {
            const url = await upload_file_to_cloudinary(fs.readFileSync(local_path), {
              resource_type: CloudinaryResourceType.IMAGE,
              folder: CloudinaryFolders.KEY_PROJECTS,
              filename: local_image_name,
            });
            if (url) {
              image_url = url;
            }
          } catch {
            void 0;
          }
        }
      }

      row.image_url = image_url;
      row.slides = row.slides ?? [];
      seeded.push(KeyProject.from_dict(row));
    }

    await this.repository.add_many_key_projects(seeded);
    return seeded.length;
  }

  async _build_additional_slides(
    slides_meta: SlideMeta[],
    slide_files: File[],
  ): Promise<Record<string, unknown>[]> {
    const slides: Record<string, unknown>[] = [];
    const filesByName = new Map<string, File>();
    for (const file of slide_files ?? []) {
      if (file) {
        filesByName.set(file.name, file);
      }
    }

    for (let index = 0; index < (slides_meta ?? []).length; index += 1) {
      const slide_meta = slides_meta[index] ?? {};
      const image_field = slide_meta.image_field;
      if (!image_field) {
        continue;
      }

      const slide_file = filesByName.get(String(image_field)) ?? null;
      if (!slide_file) {
        continue;
      }

      const image_url = await this._upload_image_file(slide_file);
      slides.push({
        id: crypto.randomUUID(),
        sort_order: index,
        image_url,
        title: this._localized_map(slide_meta.title),
        description: this._localized_map(slide_meta.description),
      });
    }

    return slides;
  }

  async _build_additional_slides_for_update(
    slides_meta: SlideMeta[],
    slide_files: File[],
    existing_slides: Record<string, any>[],
  ): Promise<[Record<string, unknown>[], string[]]> {
    const existing_list = existing_slides ?? [];
    const existing_by_id = new Map<string, Record<string, any>>();
    for (const slide of existing_list) {
      const id = (slide ?? {}).id;
      if (id) {
        existing_by_id.set(String(id), slide);
      }
    }

    const filesByName = new Map<string, File>();
    for (const file of slide_files ?? []) {
      if (file) {
        filesByName.set(file.name, file);
      }
    }

    const slides: Record<string, unknown>[] = [];
    const uploaded_urls: string[] = [];
    const kept_existing_urls = new Set<string>();
    const cleaned_urls = new Set<string>();

    const entries = slides_meta ?? [];
    for (let index = 0; index < entries.length; index += 1) {
      const slide_meta = entries[index] ?? {};
      const slide_id = String(slide_meta.id ?? "") || crypto.randomUUID();
      const previous = existing_by_id.get(slide_id) ?? {};
      const existing_image_url = slide_meta.existing_image_url || previous.image_url;

      const image_field = slide_meta.image_field;
      const slide_file = image_field ? filesByName.get(String(image_field)) ?? null : null;

      let image_url: string | null;

      if (slide_file) {
        image_url = await this._upload_image_file(slide_file);
        uploaded_urls.push(image_url);

        if (existing_image_url && existing_image_url !== image_url) {
          await this._cleanup_image_url(existing_image_url);
          cleaned_urls.add(existing_image_url);
        }
      } else {
        image_url = existing_image_url ?? null;
        if (image_url) {
          kept_existing_urls.add(image_url);
        }
      }

      if (!image_url) {
        continue;
      }

      slides.push({
        id: slide_id,
        sort_order: index,
        image_url,
        title: this._localized_map(slide_meta.title, previous.title),
        description: this._localized_map(slide_meta.description, previous.description),
      });
    }

    for (const slide of existing_list) {
      const url = (slide ?? {}).image_url;
      if (!url) {
        continue;
      }
      const still_present = slides.some((item) => item.image_url === url);
      if (!still_present && !kept_existing_urls.has(url) && !cleaned_urls.has(url)) {
        await this._cleanup_image_url(url);
      }
    }

    return [slides, uploaded_urls];
  }

  async _upload_image_file(image_file: File): Promise<string> {
    const buffer = Buffer.from(await image_file.arrayBuffer());
    const url = await upload_file_to_cloudinary(buffer, {
      resource_type: CloudinaryResourceType.IMAGE,
      folder: CloudinaryFolders.KEY_PROJECTS,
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

  _localized_map(value: unknown, fallback: unknown = null): Record<string, string> {
    const locales = ["en", "ceb", "fr", "fil_PH"];

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      const anyValue = locales.some((locale) => String(record[locale] ?? "").trim());
      if (anyValue) {
        return normalized_text_map(value);
      }
    }

    if (typeof value === "string" && value.trim()) {
      return same_text_map(value.trim());
    }

    if (fallback && typeof fallback === "object" && !Array.isArray(fallback)) {
      return normalized_text_map(fallback);
    }

    return normalized_text_map(null);
  }

  _default_project_seed_data(): MongoDocument[] {
    return [
      {
        id: "kp-jaom-connect",
        title: sameText("JAOM-CONNECT"),
        description: sameText(
          "Community platform project with Angular and Laravel featuring user flows, content pages, and admin-ready app integrations.",
        ),
        stack: "Angular • Laravel",
        status: "shipped",
        local_image_name: "jaom.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 1,
        is_active: true,
        slides: [],
      },
      {
        id: "kp-ai-voice",
        title: sameText("AI Voice Recognition"),
        description: sameText(
          "Experimental Python project focused on speech recognition workflows and audio-processing exploration.",
        ),
        stack: "Python",
        status: "building",
        local_image_name: "no-project.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 2,
        is_active: true,
        slides: [],
      },
      {
        id: "kp-billing-gpay",
        title: sameText("BillingSolution-G-Pay"),
        description: sameText(
          "Laravel-based billing workflow prototype for payment-oriented business operations and tracking.",
        ),
        stack: "Laravel",
        status: "shipped",
        local_image_name: "no-project.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 3,
        is_active: true,
        slides: [],
      },
      {
        id: "kp-tourist-booking",
        title: sameText("TouristSpot Booking System"),
        description: sameText(
          "Booking management system concept for tourism reservations, schedules, and customer interactions.",
        ),
        stack: "Laravel",
        status: "shipped",
        local_image_name: "no-project.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 4,
        is_active: true,
        slides: [],
      },
      {
        id: "kp-tech-booking",
        title: sameText("Technician Booking System"),
        description: sameText(
          "Service booking flow prototype connecting customers with technicians through structured scheduling.",
        ),
        stack: "Angular • Laravel",
        status: "building",
        local_image_name: "no-project.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 5,
        is_active: true,
        slides: [],
      },
      {
        id: "kp-socio-fanline",
        title: sameText("Socio-Fanline"),
        description: sameText(
          "Frontend-focused concept project exploring social-style UI layouts and presentation design.",
        ),
        stack: "HTML • CSS",
        status: "planned",
        local_image_name: "no-project.webp",
        demo_url: "",
        repo_url: "",
        sort_order: 6,
        is_active: true,
        slides: [],
      },
    ];
  }
}
