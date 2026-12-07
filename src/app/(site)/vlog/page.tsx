import { SitePage } from "@/components/site/SitePage";
import { Pagination } from "@/components/site/Pagination";
import { Searchbar } from "@/components/site/Searchbar";
import { VlogGrid } from "@/components/site/VlogGrid";
import type { VlogCardData, VlogGridLabels } from "@/components/site/VlogGrid";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { VideoRepository } from "@/Repositories/VideoRepository";
import { VideoService } from "@/Services/VideoService";
import { SortOrder } from "@/core/configurations";
import { get_random_tags } from "@/utils/data";
import { localized_text } from "@/utils/localized";
import { media_src } from "@/utils/media-url";
import { record_page_visit } from "@/lib/visit-tracking";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const ctx = await get_page_context("/vlog", "pages.vlog");
  return seo_metadata(ctx.seo);
}

const ITEMS_PER_PAGE = 3;

function video_source(vlog: Record<string, any>): string {
  if (vlog.file) {
    return `/static/${String(vlog.file).replace(/^\/+/, "")}`;
  }
  return media_src(vlog.video_url);
}

export default async function VlogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  record_page_visit("/vlog");
  const params = await searchParams;
  const search_query = String(params.search ?? "").trim();
  const tags_query = String(params.tags ?? "").trim();
  const parsed_page = Number.parseInt(String(params.page ?? "1"), 10);
  const page = Number.isNaN(parsed_page) ? 1 : parsed_page;
  const ctx = await get_page_context("/vlog", "pages.vlog");

  const service = new VideoService(new VideoRepository());
  const [video_list, total] = await service.search_video_paginated(
    search_query,
    tags_query,
    ctx.locale,
    page,
    ITEMS_PER_PAGE,
    SortOrder.DESC,
  );
  const vlogs = video_list.map((video) => video.to_dict());
  const total_pages = Math.ceil(total / ITEMS_PER_PAGE);
  const random_tags = get_random_tags(await service.get_all_tags(100), 12);

  const vlog_items: VlogCardData[] = vlogs.map((vlog) => ({
    id: String(vlog._id),
    video: video_source(vlog),
    title: localized_text(vlog.title, ctx.locale),
    description: localized_text(vlog.description, ctx.locale),
    tags: Array.isArray(vlog.tags) ? vlog.tags.map(String) : [],
  }));

  const vlog_labels: VlogGridLabels = {
    like: ctx.t("Action_Like"),
    comment: ctx.t("Action_Comment"),
    share: ctx.t("Action_Share"),
    shared: ctx.t("Share_State_Shared"),
    copied: ctx.t("Share_State_Copied"),
    error: ctx.t("Share_State_Error"),
    shareDefaultTitle: ctx.t("Vlog_Share_Default_Title"),
    shareDefaultText: ctx.t("Vlog_Share_Default_Text"),
    sharePrompt: ctx.t("Share_Copy_Link_Prompt"),
    badge: ctx.t("Vlog_Badge_Label"),
    tagsLabel: ctx.t("Tags_Label"),
    engagementAria: ctx.t("Vlog_Engagement_Aria"),
  };

  return (
    <SitePage
      page_key="vlog"
      pathname="/vlog"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
      extra_globals={{
        baseUrl: "vlog-comments",
        idType: "vlog_id",
      }}
    >
      <div className="vlog-search-shell">
        <Searchbar base_url="/vlog" random_tags={random_tags} locale={ctx.locale} />
      </div>
      <section id="vlog" className="lazy-reveal">
        <div className="vlog-shell">
          <div className="vlog-header">
            <div className="vlog-header__copy">
              <span className="vlog-header__badge">
                <ion-icon name="play-circle-outline" />
                {ctx.t("Vlog_Channel_Badge")}
              </span>
              <h1 className="vlog-header__title">{ctx.t("Vlog")}</h1>
              <p className="vlog-header__subtitle">{ctx.t("Vlog_Header_Subtitle")}</p>
            </div>
            <div className="vlog-header__stats" aria-label={ctx.t("Vlog_Stats_Aria")}>
              <div className="vlog-stat-card">
                <span className="vlog-stat-card__value">{page}</span>
                <span className="vlog-stat-card__label">{ctx.t("pagination_page")}</span>
              </div>
              <div className="vlog-stat-card">
                <span className="vlog-stat-card__value">{total_pages}</span>
                <span className="vlog-stat-card__label">{ctx.t("Pages_Label")}</span>
              </div>
            </div>
          </div>

          <VlogGrid items={vlog_items} labels={vlog_labels} />
        </div>
        <Pagination
          base_url="/vlog"
          current_page={page}
          total_pages={total_pages}
          search_query={search_query}
          tags_query={tags_query}
          t={ctx.t}
        />
      </section>
    </SitePage>
  );
}
