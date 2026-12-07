import crypto from "node:crypto";
import type { IBuiltAppRepository } from "@/Repositories/Interfaces/IBuiltAppRepository";
import { BuiltApp } from "@/Models/BuiltApp";
import { SortOrder } from "@/core/configurations";
import { CloudinaryFolders, CloudinaryResourceType, CLOUDINARY_HOST } from "@/constants/cloudinary";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import { SeedService } from "@/Services/SeedService";
import builtAppsSeed from "@/data/built_apps.json";
import type { MongoDocument } from "@/Repositories/BaseRepository";

type SnapshotMeta = Record<string, any>;

export class BuiltAppService {
  readonly repository: IBuiltAppRepository;

  constructor(repository: IBuiltAppRepository) {
    this.repository = repository;
  }

  async get_built_app_by_id(app_id: string): Promise<MongoDocument | null> {
    return this.repository.get_built_app_by_id(app_id);
  }

  async get_paginated_built_apps(
    page: number,
    per_page: number,
    order: unknown = SortOrder.DESC,
    search_query = "",
    platform_filter = "",
    is_active_filter: boolean | null = null,
  ): Promise<[BuiltApp[], number]> {
    const [data, total] = await this.repository.get_paginated_built_apps(
      page,
      per_page,
      order,
      search_query,
      platform_filter,
      is_active_filter,
    );
    return [data.map((item) => BuiltApp.from_dict(item)), total];
  }

  async get_active_built_apps(): Promise<BuiltApp[]> {
    const rows = await this.repository.get_active_built_apps();
    return rows.map((item) => BuiltApp.from_dict(item));
  }

  async get_active_built_app_by_slug(slug: string): Promise<BuiltApp | null> {
    const item = await this.repository.find_active_built_app_by_slug(slug);
    return item ? BuiltApp.from_dict(item) : null;
  }

  async add_built_app(
    data: MongoDocument & { icon_image_file?: File | null; snapshot_files?: File[] | null },
  ): Promise<string> {
    if (!data.id) {
      data.id = crypto.randomUUID();
    }

    const nameMap = (data.name as Record<string, string>) ?? {};
    const base_slug = this._normalize_slug(data.slug || nameMap.en || "");
    data.slug = await this._ensure_unique_slug(base_slug);

    const uploaded_urls: string[] = [];
    try {
      const icon_image_file = data.icon_image_file ?? null;
      delete data.icon_image_file;

      if (icon_image_file) {
        const icon_image_url = await this._upload_snapshot_file(icon_image_file);
        uploaded_urls.push(icon_image_url);
        data.icon_image_url = icon_image_url;
      }

      const snapshot_files = data.snapshot_files ?? null;
      delete data.snapshot_files;

      data.snapshots = await this._build_new_snapshots(snapshot_files ?? [], uploaded_urls);

      const built_app = BuiltApp.from_dict(data);
      return this.repository.add_built_app(built_app);
    } catch (error) {
      for (const url of uploaded_urls) {
        await this._cleanup_image_url(url);
      }
      throw error;
    }
  }

  async update_built_app(
    app_id: string,
    data: MongoDocument & { icon_image_file?: File | null; snapshot_files?: File[] | null },
  ): Promise<boolean> {
    const existing = await this.get_built_app_by_id(app_id);
    if (!existing) {
      return false;
    }

    const name = data.name || existing.name || {};
    const short_description = data.short_description || existing.short_description || {};
    const full_description = data.full_description || existing.full_description || {};

    const requested_slug = String(data.slug ?? "").trim();
    const current_slug = existing.slug ?? "";
    let new_slug: string;

    if (requested_slug) {
      const normalized = this._normalize_slug(requested_slug);
      new_slug =
        normalized !== current_slug
          ? await this._ensure_unique_slug(normalized, app_id)
          : current_slug;
    } else {
      new_slug =
        current_slug ||
        (await this._ensure_unique_slug(this._normalize_slug((name as any)?.en ?? "")));
    }

    const update_data: MongoDocument = {
      id: existing.id || crypto.randomUUID(),
      slug: new_slug,
      name,
      short_description,
      full_description,
      technologies:
        data.technologies !== undefined && data.technologies !== null
          ? data.technologies
          : existing.technologies ?? [],
      platform: data.platform || existing.platform || "Mobile",
      version: data.version !== undefined && data.version !== null ? data.version : existing.version ?? "",
      icon: data.icon !== undefined && data.icon !== null ? data.icon : existing.icon ?? "apps-outline",
      icon_image_url: existing.icon_image_url ?? "",
      download_url:
        data.download_url !== undefined && data.download_url !== null
          ? data.download_url
          : existing.download_url ?? "",
      sort_order:
        data.sort_order !== undefined && data.sort_order !== null ? data.sort_order : existing.sort_order ?? 0,
      is_active:
        data.is_active !== undefined && data.is_active !== null ? data.is_active : existing.is_active ?? true,
    };

    const snapshots_meta = data.snapshots_meta;
    delete data.snapshots_meta;

    let uploaded_urls: string[] = [];

    try {
      const icon_image_file = data.icon_image_file ?? null;
      delete data.icon_image_file;

      if (icon_image_file) {
        const new_icon_image_url = await this._upload_snapshot_file(icon_image_file);
        uploaded_urls.push(new_icon_image_url);
        update_data.icon_image_url = new_icon_image_url;
        await this._cleanup_image_url(existing.icon_image_url ?? "");
      }

      if (snapshots_meta === undefined || snapshots_meta === null) {
        update_data.snapshots = existing.snapshots ?? [];
      } else {
        const snapshot_files = data.snapshot_files ?? [];
        delete data.snapshot_files;

        const [snapshots, snapshot_uploaded] = await this._build_snapshots_for_update(
          snapshots_meta as SnapshotMeta[],
          snapshot_files,
          existing.snapshots ?? [],
        );
        update_data.snapshots = snapshots;
        uploaded_urls = uploaded_urls.concat(snapshot_uploaded);
      }

      return this.repository.update_built_app(app_id, BuiltApp.from_dict(update_data));
    } catch (error) {
      for (const url of uploaded_urls) {
        await this._cleanup_image_url(url);
      }
      throw error;
    }
  }

  async delete_built_app(app_id: string): Promise<boolean> {
    const existing = await this.get_built_app_by_id(app_id);
    if (!existing) {
      return false;
    }

    for (const snapshot of existing.snapshots ?? []) {
      const url = (snapshot ?? {}).image_url;
      if (url) {
        await this._cleanup_image_url(url);
      }
    }
    await this._cleanup_image_url(existing.icon_image_url ?? "");
    return this.repository.delete_built_app(app_id);
  }

  async seed_default_built_apps_if_empty(): Promise<number> {
    return SeedService.ensure_seeded(
      () => this.repository.count_built_apps(),
      () => this._seed_default_built_apps(),
    );
  }

  async _seed_default_built_apps(): Promise<number> {
    const seeded: BuiltApp[] = [];

    (builtAppsSeed as Record<string, any>[]).forEach((row, index) => {
      seeded.push(
        BuiltApp.from_dict({
          id: `app-${row.slug}`,
          slug: row.slug,
          name: this._same_text(row.name),
          short_description: this._same_text(row.short_description),
          full_description: this._same_paragraphs(row.full_description),
          platform: row.platform,
          version: row.version,
          icon: row.icon,
          icon_image_url: row.icon_image_url ?? "",
          snapshots: [],
          download_url: row.download_url ?? "#",
          sort_order: index + 1,
          is_active: true,
        }),
      );
    });

    await this.repository.add_many_built_apps(seeded);
    return seeded.length;
  }

  async _build_new_snapshots(files: File[], uploaded_urls: string[]): Promise<Record<string, unknown>[]> {
    const snapshots: Record<string, unknown>[] = [];

    for (const file of files) {
      if (!file) {
        continue;
      }
      const url = await this._upload_snapshot_file(file);
      uploaded_urls.push(url);
      snapshots.push({
        id: crypto.randomUUID(),
        sort_order: snapshots.length,
        image_url: url,
      });
    }

    return snapshots;
  }

  async _build_snapshots_for_update(
    snapshots_meta: SnapshotMeta[],
    snapshot_files: File[],
    existing_snapshots: Record<string, any>[],
  ): Promise<[Record<string, unknown>[], string[]]> {
    const existing_list = existing_snapshots ?? [];
    const existing_by_id = new Map<string, Record<string, any>>();
    for (const snapshot of existing_list) {
      const id = (snapshot ?? {}).id;
      if (id) {
        existing_by_id.set(String(id), snapshot);
      }
    }

    const filesByName = new Map<string, File>();
    for (const file of snapshot_files ?? []) {
      if (file) {
        filesByName.set(file.name, file);
      }
    }

    const snapshots: Record<string, unknown>[] = [];
    const uploaded_urls: string[] = [];

    for (const meta of snapshots_meta ?? []) {
      const entry = meta ?? {};
      const meta_id = String(entry.id ?? "");

      if (entry.remove) {
        const previous = existing_by_id.get(meta_id) ?? {};
        const removed_url = previous.image_url;
        if (removed_url) {
          await this._cleanup_image_url(removed_url);
        }
        continue;
      }

      const image_field = entry.image_field;
      const snapshot_file = image_field ? filesByName.get(String(image_field)) ?? null : null;

      let url: string | null;

      if (snapshot_file) {
        url = await this._upload_snapshot_file(snapshot_file);
        uploaded_urls.push(url);

        const previous = existing_by_id.get(meta_id) ?? {};
        const old_url = previous.image_url;
        if (old_url) {
          await this._cleanup_image_url(old_url);
        }
      } else if (meta_id && existing_by_id.has(meta_id)) {
        url = existing_by_id.get(meta_id)?.image_url ?? null;
      } else {
        continue;
      }

      if (!url) {
        continue;
      }

      snapshots.push({
        id: meta_id || crypto.randomUUID(),
        sort_order: snapshots.length,
        image_url: url,
      });
    }

    for (const snapshot of existing_list) {
      const url = (snapshot ?? {}).image_url;
      if (!url) {
        continue;
      }
      const still_present = snapshots.some((item) => item.image_url === url);
      if (!still_present) {
        await this._cleanup_image_url(url);
      }
    }

    return [snapshots, uploaded_urls];
  }

  async _upload_snapshot_file(snapshot_file: File): Promise<string> {
    const buffer = Buffer.from(await snapshot_file.arrayBuffer());
    const url = await upload_file_to_cloudinary(buffer, {
      resource_type: CloudinaryResourceType.IMAGE,
      folder: CloudinaryFolders.BUILT_APPS,
      filename: snapshot_file.name,
    });
    return url ?? "";
  }

  async _cleanup_image_url(url: unknown): Promise<void> {
    if (!url || !String(url).includes(CLOUDINARY_HOST)) {
      return;
    }
    await cleanup_uploaded_files(null, String(url));
  }

  _normalize_slug(value: unknown): string {
    const slug = String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug || `app-${crypto.randomUUID().replace(/-/g, "").slice(0, 6)}`;
  }

  async _ensure_unique_slug(base_slug: string, exclude_id: string | null = null): Promise<string> {
    const candidates = await this.repository.find_by_slug_like(base_slug);
    const taken = new Set<string>();
    for (const item of candidates) {
      if (exclude_id && String(item._id) === String(exclude_id)) {
        continue;
      }
      taken.add(String(item.slug ?? "").toLowerCase());
    }

    if (!taken.has(base_slug.toLowerCase())) {
      return base_slug;
    }

    let counter = 2;
    while (taken.has(`${base_slug}-${counter}`.toLowerCase())) {
      counter += 1;
    }
    return `${base_slug}-${counter}`;
  }

  _same_text(text: unknown): Record<string, string> {
    const value = String(text ?? "");
    return { en: value, ceb: value, fr: value, fil_PH: value };
  }

  _same_paragraphs(paragraphs: unknown): Record<string, string[]> {
    const cleaned = (Array.isArray(paragraphs) ? paragraphs : [])
      .map((p) => String(p).trim())
      .filter(Boolean);
    return {
      en: [...cleaned],
      ceb: [...cleaned],
      fr: [...cleaned],
      fil_PH: [...cleaned],
    };
  }
}
