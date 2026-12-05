import { KeyProjectRepository } from "@/Repositories/KeyProjectRepository";
import { KeyProjectService } from "@/Services/KeyProjectService";
import { CompanyRoadmapRepository } from "@/Repositories/CompanyRoadmapRepository";
import { CompanyRoadmapService } from "@/Services/CompanyRoadmapService";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { BuiltAppService } from "@/Services/BuiltAppService";
import {
  localized_list_from_map,
  localized_value_from_map,
  locale_key,
  merge_seed_localized_list_map,
  merge_seed_localized_map,
} from "@/core/i18n";
import {
  localized_roadmap_employment_type,
  resolve_built_app_display,
  resolve_project_stack_display,
} from "@/Services/PortfolioDisplayService";
import key_project_seed_i18n from "@/data/key_project_seeds.json";
import career_roadmap_seed_i18n from "@/data/career_roadmap_seeds.json";
import { media_src } from "@/utils/media-url";

type Translate = (msgid: string) => string;

const SEED_CHECK_AT: Record<string, number> = {};

function should_seed(key: string, ttl_seconds = 300): boolean {
  const now = Date.now();
  const last = SEED_CHECK_AT[key] ?? 0;
  if (now - last < ttl_seconds * 1000) {
    return false;
  }
  SEED_CHECK_AT[key] = now;
  return true;
}

async function seed_if_needed(): Promise<void> {
  const key_project_service = new KeyProjectService(new KeyProjectRepository());
  const company_roadmap_service = new CompanyRoadmapService(new CompanyRoadmapRepository());
  const built_app_service = new BuiltAppService(new BuiltAppRepository());

  if (should_seed("key_projects")) {
    try {
      await key_project_service.seed_default_projects_if_empty();
    } catch {
      void 0;
    }
  }
  if (should_seed("company_roadmaps")) {
    try {
      await company_roadmap_service.seed_default_company_roadmaps_if_empty();
    } catch {
      void 0;
    }
  }
  if (should_seed("built_apps")) {
    try {
      await built_app_service.seed_default_built_apps_if_empty();
    } catch {
      void 0;
    }
  }
}

function built_app_with_media_urls(app: Record<string, any>): Record<string, any> {
  const snapshots = Array.isArray(app.snapshots)
    ? app.snapshots.map((snapshot: Record<string, any>) => ({
        ...snapshot,
        image_url: media_src(snapshot.image_url),
      }))
    : [];
  return {
    ...app,
    icon_image_url: media_src(app.icon_image_url),
    snapshots,
  };
}

export async function get_profile_data(locale_value: string, t: Translate) {
  await seed_if_needed();

  const key_project_service = new KeyProjectService(new KeyProjectRepository());
  const company_roadmap_service = new CompanyRoadmapService(new CompanyRoadmapRepository());
  const built_app_service = new BuiltAppService(new BuiltAppRepository());

  const locale = locale_key(locale_value);
  const key_projects = (await key_project_service.get_active_key_projects()).map((project) =>
    project.to_dict(),
  );
  const key_project_columns: Record<string, Record<string, any>[]> = {
    shipped: [],
    building: [],
    planned: [],
  };
  const seeds = key_project_seed_i18n as Record<string, Record<string, any>>;

  for (const project of key_projects) {
    const seed_i18n = seeds[String(project.id ?? "").trim()] ?? {};
    const title_map = merge_seed_localized_map(project.title, seed_i18n.title);
    const description_map = merge_seed_localized_map(project.description, seed_i18n.description);
    const modal_slides: Record<string, any>[] = [];

    const cover_url = media_src(project.image_url);
    if (cover_url) {
      modal_slides.push({
        src: cover_url,
        titles: title_map && Object.keys(title_map).length ? title_map : { en: "Project Preview" },
        descriptions: description_map && Object.keys(description_map).length ? description_map : { en: "" },
      });
    }

    for (const raw_slide of (project.slides as any[]) ?? []) {
      const slide = (raw_slide ?? {}) as Record<string, any>;
      const slide_title = slide.title ?? {};
      const slide_description = slide.description ?? {};
      const slide_url = media_src(slide.image_url);
      if (!slide_url) {
        continue;
      }
      modal_slides.push({
        src: slide_url,
        titles: Object.keys(slide_title).length ? slide_title : title_map,
        descriptions: Object.keys(slide_description).length ? slide_description : description_map,
      });
    }

    const display_project: Record<string, any> = {
      ...project,
      image_url: media_src(project.image_url),
      display_title: localized_value_from_map(title_map, locale, "Untitled Project"),
      display_description: localized_value_from_map(description_map, locale, ""),
      display_stack: resolve_project_stack_display(project.stack, locale, seed_i18n.stack),
      modal_slides,
    };

    let project_status = String(display_project.status ?? "planned");
    if (!(project_status in key_project_columns)) {
      project_status = "planned";
    }
    key_project_columns[project_status].push(display_project);
  }

  for (const projects of Object.values(key_project_columns)) {
    const column_gallery: Record<string, any>[] = [];
    for (const project of projects) {
      const project_slides = [...(project.modal_slides ?? [])];
      project._column_gallery_offset = column_gallery.length;
      if (project_slides.length) {
        column_gallery.push(...project_slides);
      }
    }
    for (const project of projects) {
      const project_slides = [...(project.modal_slides ?? [])];
      if (project_slides.length > 1) {
        project.modal_gallery_items = project_slides;
        project.modal_gallery_start_index = 0;
      } else if (column_gallery.length > 1 && project_slides.length) {
        project.modal_gallery_items = column_gallery;
        project.modal_gallery_start_index = Number(project._column_gallery_offset ?? 0);
      } else {
        project.modal_gallery_items = project_slides;
        project.modal_gallery_start_index = 0;
      }
    }
  }
  for (const projects of Object.values(key_project_columns)) {
    for (const project of projects) {
      delete project._column_gallery_offset;
    }
  }

  const roadmap_seeds = career_roadmap_seed_i18n as Record<string, Record<string, any>>;
  const company_roadmap_entries: Record<string, any>[] = [];
  const roadmap_rows = (await company_roadmap_service.get_active_company_roadmaps()).map((entry) =>
    entry.to_dict(),
  );

  for (const entry of roadmap_rows) {
    const roadmap_seed_i18n = roadmap_seeds[String(entry.id ?? "").trim()] ?? {};
    const role_title_map = merge_seed_localized_map(
      entry.role_title_i18n ?? entry.role_title,
      roadmap_seed_i18n.role_title,
    );
    const definition_map = merge_seed_localized_map(
      entry.definition_i18n ?? entry.definition,
      roadmap_seed_i18n.definition,
    );
    const summary_map = merge_seed_localized_map(
      entry.summary_i18n ?? entry.summary,
      roadmap_seed_i18n.summary,
    );
    const highlights_map = merge_seed_localized_list_map(
      entry.highlights_i18n ?? entry.highlights,
      roadmap_seed_i18n.highlights,
    );

    const activities: Record<string, any>[] = [];
    const entry_activities = (entry.activities as any[]) ?? [];
    for (let activity_index = 0; activity_index < entry_activities.length; activity_index += 1) {
      const activity = (entry_activities[activity_index] ?? {}) as Record<string, any>;
      const image_url = media_src(activity.image_url);
      if (!image_url) {
        continue;
      }
      const seeded_activities = (roadmap_seed_i18n.activities as any[]) ?? [];
      const activity_seed =
        activity_index < seeded_activities.length ? seeded_activities[activity_index] ?? {} : {};
      const title_map = merge_seed_localized_map(
        activity.title_i18n ?? activity.title,
        activity_seed.title,
      );
      const caption_map = merge_seed_localized_map(
        activity.caption_i18n ?? activity.caption,
        activity_seed.caption,
      );
      activities.push({
        image_url,
        title: localized_value_from_map(
          title_map,
          locale,
          String(activity.title ?? "").trim(),
        ),
        caption: localized_value_from_map(
          caption_map,
          locale,
          String(activity.caption ?? "").trim(),
        ),
      });
    }

    if (!activities.length && entry.cover_image_url) {
      activities.push({
        image_url: media_src(entry.cover_image_url),
        title: t("Career_Roadmap_Work_Highlight"),
        caption: "",
      });
    }

    company_roadmap_entries.push({
      ...entry,
      company_name: String(entry.company_name ?? "").trim(),
      role_title: localized_value_from_map(
        role_title_map,
        locale,
        String(entry.role_title ?? "").trim(),
      ),
      period: String(entry.period ?? "").trim(),
      employment_type: localized_roadmap_employment_type(
        entry.employment_type ?? "experience",
        t,
      ),
      location: String(entry.location ?? "").trim(),
      definition: localized_value_from_map(
        definition_map,
        locale,
        String(entry.definition ?? "").trim(),
      ),
      summary: localized_value_from_map(
        summary_map,
        locale,
        String(entry.summary ?? "").trim(),
      ),
      highlights: localized_list_from_map(highlights_map, locale),
      cover_image_url: media_src(entry.cover_image_url),
      activities_display: activities.slice(0, 6),
      accent_color: String(entry.accent_color ?? "#2962ff"),
    });
  }

  const built_apps = (await built_app_service.get_active_built_apps()).map((app) =>
    built_app_with_media_urls(resolve_built_app_display(app.to_dict(), locale_value)),
  );

  return { key_project_columns, company_roadmap_entries, built_apps };
}
