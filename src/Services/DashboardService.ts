import { MusicRepository } from "@/Repositories/MusicRepository";
import { GalleryRepository } from "@/Repositories/GalleryRepository";
import { VideoRepository } from "@/Repositories/VideoRepository";
import { KeyProjectRepository } from "@/Repositories/KeyProjectRepository";
import { CompanyRoadmapRepository } from "@/Repositories/CompanyRoadmapRepository";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { ActivityLogRepository } from "@/Repositories/ActivityLogRepository";
import type { IMusicRepository } from "@/Repositories/Interfaces/IMusicRepository";
import type { IGalleryRepository } from "@/Repositories/Interfaces/IGalleryRepository";
import type { IVideoRepository } from "@/Repositories/Interfaces/IVideoRepository";
import type { IKeyProjectRepository } from "@/Repositories/Interfaces/IKeyProjectRepository";
import type { ICompanyRoadmapRepository } from "@/Repositories/Interfaces/ICompanyRoadmapRepository";
import type { IBuiltAppRepository } from "@/Repositories/Interfaces/IBuiltAppRepository";
import type { IActivityLogRepository } from "@/Repositories/Interfaces/IActivityLogRepository";
import { VisitService } from "@/Services/VisitService";
import { VisitRepository } from "@/Repositories/VisitRepository";
import { SortOrder } from "@/core/configurations";
import type { MongoDocument } from "@/Repositories/BaseRepository";

export type DashboardSummary = {
  visitor_total_count: number;
  bot_total_count: number;
  total_count: number;
  total_music: number;
  total_gallery: number;
  total_video: number;
  total_projects: number;
  total_roadmaps: number;
  total_built_apps: number;
  device_breakdown: unknown[];
  recent_activity: MongoDocument[];
};

export type DashboardDeps = {
  music_repo?: IMusicRepository | null;
  gallery_repo?: IGalleryRepository | null;
  video_repo?: IVideoRepository | null;
  key_project_repo?: IKeyProjectRepository | null;
  company_roadmap_repo?: ICompanyRoadmapRepository | null;
  built_app_repo?: IBuiltAppRepository | null;
  activity_repo?: IActivityLogRepository | null;
  visit_service?: VisitService | null;
};

export class DashboardService {
  private _music_repo: IMusicRepository | null;
  private _gallery_repo: IGalleryRepository | null;
  private _video_repo: IVideoRepository | null;
  private _key_project_repo: IKeyProjectRepository | null;
  private _company_roadmap_repo: ICompanyRoadmapRepository | null;
  private _built_app_repo: IBuiltAppRepository | null;
  private _activity_repo: IActivityLogRepository | null;
  private _visit_service: VisitService | null;

  constructor(deps: DashboardDeps = {}) {
    this._music_repo = deps.music_repo ?? null;
    this._gallery_repo = deps.gallery_repo ?? null;
    this._video_repo = deps.video_repo ?? null;
    this._key_project_repo = deps.key_project_repo ?? null;
    this._company_roadmap_repo = deps.company_roadmap_repo ?? null;
    this._built_app_repo = deps.built_app_repo ?? null;
    this._activity_repo = deps.activity_repo ?? null;
    this._visit_service = deps.visit_service ?? null;
  }

  get music_repo(): IMusicRepository {
    if (!this._music_repo) {
      this._music_repo = new MusicRepository();
    }
    return this._music_repo;
  }

  set music_repo(value: IMusicRepository) {
    this._music_repo = value;
  }

  get gallery_repo(): IGalleryRepository {
    if (!this._gallery_repo) {
      this._gallery_repo = new GalleryRepository();
    }
    return this._gallery_repo;
  }

  set gallery_repo(value: IGalleryRepository) {
    this._gallery_repo = value;
  }

  get video_repo(): IVideoRepository {
    if (!this._video_repo) {
      this._video_repo = new VideoRepository();
    }
    return this._video_repo;
  }

  set video_repo(value: IVideoRepository) {
    this._video_repo = value;
  }

  get key_project_repo(): IKeyProjectRepository {
    if (!this._key_project_repo) {
      this._key_project_repo = new KeyProjectRepository();
    }
    return this._key_project_repo;
  }

  set key_project_repo(value: IKeyProjectRepository) {
    this._key_project_repo = value;
  }

  get company_roadmap_repo(): ICompanyRoadmapRepository {
    if (!this._company_roadmap_repo) {
      this._company_roadmap_repo = new CompanyRoadmapRepository();
    }
    return this._company_roadmap_repo;
  }

  set company_roadmap_repo(value: ICompanyRoadmapRepository) {
    this._company_roadmap_repo = value;
  }

  get built_app_repo(): IBuiltAppRepository {
    if (!this._built_app_repo) {
      this._built_app_repo = new BuiltAppRepository();
    }
    return this._built_app_repo;
  }

  set built_app_repo(value: IBuiltAppRepository) {
    this._built_app_repo = value;
  }

  get activity_repo(): IActivityLogRepository {
    if (!this._activity_repo) {
      this._activity_repo = new ActivityLogRepository();
    }
    return this._activity_repo;
  }

  set activity_repo(value: IActivityLogRepository) {
    this._activity_repo = value;
  }

  get visit_service(): VisitService {
    if (!this._visit_service) {
      this._visit_service = new VisitService(new VisitRepository());
    }
    return this._visit_service;
  }

  set visit_service(value: VisitService) {
    this._visit_service = value;
  }

  async _safe_repo_count(repo: { count_documents: (filter: MongoDocument) => Promise<number> }): Promise<number> {
    try {
      return Math.trunc(await repo.count_documents({}));
    } catch {
      return 0;
    }
  }

  async _visit_type_counts(): Promise<{ visitor_total_count: number; bot_total_count: number }> {
    const visit_repo = (this.visit_service as unknown as { repository?: VisitRepository }).repository;
    if (visit_repo) {
      try {
        return await visit_repo.get_visit_type_counts();
      } catch {
        /* fall through to the service */
      }
    }
    try {
      return await this.visit_service.count_visits();
    } catch {
      return { visitor_total_count: 0, bot_total_count: 0 };
    }
  }

  async _device_breakdown(): Promise<unknown[]> {
    const visit_repo = (this.visit_service as unknown as { repository?: VisitRepository }).repository;
    if (visit_repo) {
      try {
        return await visit_repo.get_device_breakdown();
      } catch {
        return [];
      }
    }
    return [];
  }

  async get_summary(recent_limit = 0): Promise<DashboardSummary> {
    let limit = Number.parseInt(String(recent_limit), 10);
    if (Number.isNaN(limit)) {
      limit = 0;
    }
    limit = Math.max(0, Math.min(limit, 100));

    const visit_counts = await this._visit_type_counts();

    const music_total = await this._safe_repo_count(this.music_repo as any);
    const gallery_total = await this._safe_repo_count(this.gallery_repo as any);
    const video_total = await this._safe_repo_count(this.video_repo as any);
    const key_project_total = await this._safe_repo_count(this.key_project_repo as any);
    const company_roadmap_total = await this._safe_repo_count(this.company_roadmap_repo as any);
    const built_app_total = await this._safe_repo_count(this.built_app_repo as any);

    let recent: MongoDocument[] = [];
    if (limit > 0) {
      try {
        recent = await this.activity_repo.find_recent(limit);
      } catch {
        recent = [];
      }
    }

    return {
      visitor_total_count: visit_counts.visitor_total_count ?? 0,
      bot_total_count: visit_counts.bot_total_count ?? 0,
      total_count: (visit_counts.visitor_total_count ?? 0) + (visit_counts.bot_total_count ?? 0),
      total_music: Math.trunc(music_total),
      total_gallery: Math.trunc(gallery_total),
      total_video: Math.trunc(video_total),
      total_projects: Math.trunc(key_project_total),
      total_roadmaps: Math.trunc(company_roadmap_total),
      total_built_apps: Math.trunc(built_app_total),
      device_breakdown: await this._device_breakdown(),
      recent_activity: recent,
    };
  }

  async delete_activity_logs(record_ids: string[]): Promise<Record<string, unknown>> {
    try {
      const result = await this.activity_repo.delete_by_ids([...(record_ids ?? [])]);
      if (result.status === "success") {
        const deleted = Number(result.deleted_count ?? 0);
        if (record_ids && record_ids.length && !deleted) {
          return { status: "error", message: "Activity record not found." };
        }
        return {
          status: "success",
          message: `Deleted ${deleted} record(s).`,
          deleted_count: deleted,
        };
      }
      return { status: "error", message: result.message ?? "Invalid record IDs." };
    } catch (error) {
      return { status: "error", message: String(error) };
    }
  }

  async get_paginated_recent_activity(
    page = 1,
    per_page = 10,
    order: unknown = SortOrder.DESC,
    search = "",
  ): Promise<[MongoDocument[], number]> {
    try {
      return await this.activity_repo.get_paginated(page, per_page, order, search);
    } catch {
      return [[], 0];
    }
  }

  async get_recent_activity(limit = 50): Promise<MongoDocument[]> {
    try {
      return await this.activity_repo.find_recent(limit);
    } catch {
      return [];
    }
  }
}
