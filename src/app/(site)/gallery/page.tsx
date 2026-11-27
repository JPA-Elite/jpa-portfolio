import { SitePage } from "@/components/site/SitePage";
import { Clickable } from "@/components/site/Clickable";
import { Pagination } from "@/components/site/Pagination";
import { Searchbar } from "@/components/site/Searchbar";
import { get_page_context } from "@/lib/page-context";
import { GalleryRepository } from "@/Repositories/GalleryRepository";
import { GalleryService } from "@/Services/GalleryService";
import { SortOrder } from "@/core/configurations";
import { get_random_tags } from "@/utils/data";
import { localized_text, truncate_text } from "@/utils/localized";
import { record_page_visit } from "@/lib/visit-tracking";

export const dynamic = "force-dynamic";

const ITEMS_PER_PAGE = 6;

function gallery_image(item: Record<string, any>): string {
  if (item.image_url) {
    return String(item.image_url);
  }
  if (item.image_name) {
    return `/static/images/${item.image_name}`;
  }
  return "";
}

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  record_page_visit("/gallery");
  const params = await searchParams;
  const search_query = String(params.search ?? "").trim();
  const tags_query = String(params.tags ?? "").trim();
  const parsed_page = Number.parseInt(String(params.page ?? "1"), 10);
  const page = Number.isNaN(parsed_page) ? 1 : parsed_page;
  const ctx = await get_page_context("/gallery", "pages.gallery");

  const service = new GalleryService(new GalleryRepository());
  const [gallery_list, total] = await service.search_gallery_paginated(
    search_query,
    tags_query,
    ctx.locale,
    page,
    ITEMS_PER_PAGE,
    SortOrder.DESC,
  );
  const gallery_data = gallery_list.map((gallery) => gallery.to_dict());
  const total_pages = Math.ceil(total / ITEMS_PER_PAGE);
  const random_tags = get_random_tags(await service.get_all_tags(100), 12);

  const gallery_i18n = {
    shareDefaultTitle: ctx.t("Gallery_Share_Default_Title"),
    shareDefaultText: ctx.t("Gallery_Share_Default_Text"),
    shareStateShared: ctx.t("Share_State_Shared"),
    shareStateShare: ctx.t("Action_Share"),
    shareStateCopied: ctx.t("Share_State_Copied"),
    shareStateError: ctx.t("Share_State_Error"),
    sharePromptCopyLink: ctx.t("Share_Copy_Link_Prompt"),
  };

  return (
    <SitePage
      page_key="gallery"
      pathname="/gallery"
      site={ctx.site}
      locale={ctx.locale}
      t={ctx.t}
      seo={ctx.seo}
      extra_globals={{
        baseUrl: "gallery-comments",
        idType: "gallery_id",
        galleryPageI18n: gallery_i18n,
      }}
    >
      <div className="gallery-search-shell">
        <Searchbar base_url="/gallery" random_tags={random_tags} t={ctx.t} />
      </div>
      <section id="gallery" className="lazy-reveal">
        <div className="gallery-shell">
          <div className="gallery-header">
            <div className="gallery-header__copy">
              <span className="gallery-header__badge">
                <ion-icon name="images-outline" />
                {ctx.t("Gallery_Channel_Badge")}
              </span>
              <p className="gallery-header__subtitle">{ctx.t("Gallery_Header_Subtitle")}</p>
            </div>
            <div className="gallery-header__stats" aria-label={ctx.t("Gallery_Stats_Aria")}>
              <div className="gallery-stat-card">
                <span className="gallery-stat-card__value">{page}</span>
                <span className="gallery-stat-card__label">{ctx.t("pagination_page")}</span>
              </div>
              <div className="gallery-stat-card">
                <span className="gallery-stat-card__value">{total_pages}</span>
                <span className="gallery-stat-card__label">{ctx.t("Pages_Label")}</span>
              </div>
            </div>
          </div>

          <div className="gallery-container">
            {gallery_data.map((item, index) => {
              const item_title = localized_text(item.title, ctx.locale);
              const item_description = localized_text(item.description, ctx.locale);
              const item_image = gallery_image(item);
              const item_tags = Array.isArray(item.tags) ? item.tags : [];
              return (
                <article key={String(item._id)} className="gallery-item" data-gallery-id={item._id}>
                  <div className="gallery-frame">
                    <div className="media-skeleton" aria-hidden="true" />
                    <Clickable
                      as="img"
                      src={item_image}
                      alt={item_title}
                      className="gallery-image"
                      loading={index < 3 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "auto"}
                      decoding="async"
                      code={`openModal(${JSON.stringify(item_image)}, ${JSON.stringify(item_title)}, ${JSON.stringify(item_description)}, "imageModal", true, ${JSON.stringify(item._id)})`}
                    />
                    <div className="gallery-frame__overlay">
                      <span className="gallery-pill gallery-pill--accent">
                        <ion-icon name="image-outline" />
                        {ctx.t("Gallery_Badge_Label")}
                      </span>
                      {item_tags.length ? (
                        <span className="gallery-pill">
                          <ion-icon name="pricetags-outline" />
                          {item_tags.length} {ctx.t("Tags_Label")}
                        </span>
                      ) : null}
                      <div className="gallery-count-badges" aria-label={ctx.t("Gallery_Engagement_Aria")}>
                        <span className="gallery-count-badge gallery-count-badge--like">
                          <ion-icon name="heart-outline" />
                          <span className="like-count" data-raw="0">
                            0
                          </span>
                        </span>
                        <span className="gallery-count-badge">
                          <ion-icon name="chatbubble-outline" />
                          <span className="comment-count" data-raw="0">
                            0
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="gallery-content">
                    <h3 className="gallery-title">{item_title}</h3>
                    <p className="description">{truncate_text(item_description, 120)}</p>
                    {item_tags.length ? (
                      <div className="tags">
                        {item_tags.map((tag: string) => (
                          <span key={tag} className="tag">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="gallery-actions">
                      <Clickable
                        className="action-btn like-btn"
                        data-gallery-id={item._id}
                        code={`toggleLike(this, ${JSON.stringify(item._id)})`}
                      >
                        <ion-icon name="heart-outline" />
                        <span className="like-text">{ctx.t("Action_Like")}</span>
                      </Clickable>
                      <Clickable
                        className="action-btn comment-btn"
                        code={`openModal(${JSON.stringify(item_image)}, ${JSON.stringify(item_title)}, ${JSON.stringify(item_description)}, "imageModal", true, ${JSON.stringify(item._id)})`}
                      >
                        <ion-icon name="chatbubbles-outline" /> {ctx.t("Action_Comment")}
                      </Clickable>
                      <Clickable
                        className="action-btn relay-btn"
                        type="button"
                        data-share-title={item_title}
                        data-share-text={item_description}
                        data-share-url={item_image}
                        code="shareGalleryItem(this)"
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
          base_url="/gallery"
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
