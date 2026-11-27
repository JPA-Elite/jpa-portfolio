import { SitePage } from "@/components/site/SitePage";
import { Clickable } from "@/components/site/Clickable";
import { Pagination } from "@/components/site/Pagination";
import { Searchbar } from "@/components/site/Searchbar";
import { get_page_context } from "@/lib/page-context";
import { VideoRepository } from "@/Repositories/VideoRepository";
import { VideoService } from "@/Services/VideoService";
import { SortOrder } from "@/core/configurations";
import { get_random_tags } from "@/utils/data";
import { localized_text } from "@/utils/localized";
import { record_page_visit } from "@/lib/visit-tracking";

export const dynamic = "force-dynamic";

const ITEMS_PER_PAGE = 3;

function video_source(vlog: Record<string, any>): string {
  if (vlog.file) {
    return `/static/${String(vlog.file).replace(/^\/+/, "")}`;
  }
  return String(vlog.video_url ?? "");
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

  const vlog_i18n = {
    shareDefaultTitle: ctx.t("Vlog_Share_Default_Title"),
    shareDefaultText: ctx.t("Vlog_Share_Default_Text"),
    shareStateShared: ctx.t("Share_State_Shared"),
    shareStateShare: ctx.t("Action_Share"),
    shareStateCopied: ctx.t("Share_State_Copied"),
    shareStateError: ctx.t("Share_State_Error"),
    sharePromptCopyLink: ctx.t("Share_Copy_Link_Prompt"),
  };

  return (
    <SitePage
      page_key="vlog"
      pathname="/vlog"
      site={ctx.site}
      locale={ctx.locale}
      t={ctx.t}
      seo={ctx.seo}
      extra_globals={{
        baseUrl: "vlog-comments",
        idType: "vlog_id",
        vlogPageI18n: vlog_i18n,
      }}
    >
      <div className="vlog-search-shell">
        <Searchbar base_url="/vlog" random_tags={random_tags} t={ctx.t} />
      </div>
      <section id="vlog" className="lazy-reveal">
        <div className="vlog-shell">
          <div className="vlog-header">
            <div className="vlog-header__copy">
              <span className="vlog-header__badge">
                <ion-icon name="play-circle-outline" />
                {ctx.t("Vlog_Channel_Badge")}
              </span>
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

          <div className="video-container">
            {vlogs.map((vlog) => {
              const vlog_title = localized_text(vlog.title, ctx.locale);
              const vlog_description = localized_text(vlog.description, ctx.locale);
              const video_src = video_source(vlog);
              const vlog_tags = Array.isArray(vlog.tags) ? vlog.tags : [];
              return (
                <article key={String(vlog._id)} className="video-item" data-vlog-id={vlog._id}>
                  <div className="video-frame">
                    <div className="media-skeleton" aria-hidden="true" />
                    <video className="player" playsInline controls preload="metadata">
                      <source src={video_src} type="video/mp4" />
                    </video>
                    <div className="video-frame__overlay">
                      <span className="video-pill video-pill--accent">
                        <ion-icon name="tv-outline" />
                        {ctx.t("Vlog_Badge_Label")}
                      </span>
                      {vlog_tags.length ? (
                        <span className="video-pill">
                          <ion-icon name="pricetags-outline" />
                          {vlog_tags.length} {ctx.t("Tags_Label")}
                        </span>
                      ) : null}
                      <div className="video-count-badges" aria-label={ctx.t("Vlog_Engagement_Aria")}>
                        <span className="video-count-badge video-count-badge--like">
                          <ion-icon name="heart-outline" />
                          <span className="like-count" data-raw="0">
                            0
                          </span>
                        </span>
                        <span className="video-count-badge">
                          <ion-icon name="chatbubble-outline" />
                          <span className="comment-count" data-raw="0">
                            0
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="video-content">
                    <h3 className="video-title">{vlog_title}</h3>
                    <p className="video-description">{vlog_description}</p>
                    {vlog_tags.length ? (
                      <div className="tags">
                        {vlog_tags.map((tag: string) => (
                          <span key={tag} className="tag">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="vlog-actions">
                      <Clickable
                        className="action-btn like-btn"
                        data-vlog-id={vlog._id}
                        code={`toggleLike(this, ${JSON.stringify(vlog._id)})`}
                      >
                        <ion-icon name="heart-outline" />
                        <span className="like-text">{ctx.t("Action_Like")}</span>
                      </Clickable>
                      <Clickable
                        className="action-btn comment-btn"
                        code={`openModal(${JSON.stringify(vlog.video_url ?? null)}, ${JSON.stringify(vlog_title)}, ${JSON.stringify(vlog_description)}, "imageModal", true, ${JSON.stringify(vlog._id)})`}
                      >
                        <ion-icon name="chatbubbles-outline" /> {ctx.t("Action_Comment")}
                      </Clickable>
                      <Clickable
                        className="action-btn relay-btn"
                        type="button"
                        data-share-title={vlog_title}
                        data-share-text={vlog_description}
                        data-share-url={video_src}
                        code="shareVlogItem(this)"
                      >
                        <ion-icon name="share-social-outline" />
                        <span className="action-state-label">{ctx.t("Action_Share")}</span>
                      </Clickable>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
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
