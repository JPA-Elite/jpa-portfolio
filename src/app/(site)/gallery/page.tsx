import { SitePage } from "@/components/site/SitePage";
import { Pagination } from "@/components/site/Pagination";
import { Searchbar } from "@/components/site/Searchbar";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import type { GalleryCardData, GalleryGridLabels } from "@/components/site/GalleryGrid";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { GalleryRepository } from "@/Repositories/GalleryRepository";
import { GalleryService } from "@/Services/GalleryService";
import { SortOrder } from "@/core/configurations";
import { get_random_tags } from "@/utils/data";
import { media_src } from "@/utils/media-url";
import { localized_text, truncate_text } from "@/utils/localized";
import { record_page_visit } from "@/lib/visit-tracking";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const ctx = await get_page_context("/gallery", "pages.gallery");
  return seo_metadata(ctx.seo);
}

const ITEMS_PER_PAGE = 6;

function gallery_image(item: Record<string, any>): string {
  if (item.image_url) {
    return media_src(String(item.image_url));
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

  const gallery_items: GalleryCardData[] = gallery_data.map((item, index) => ({
    id: String(item._id),
    image: gallery_image(item),
    title: localized_text(item.title, ctx.locale),
    description: truncate_text(localized_text(item.description, ctx.locale), 120),
    tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    eager: index < 3,
  }));

  const gallery_labels: GalleryGridLabels = {
    like: ctx.t("Action_Like"),
    comment: ctx.t("Action_Comment"),
    share: ctx.t("Action_Share"),
    shared: ctx.t("Share_State_Shared"),
    copied: ctx.t("Share_State_Copied"),
    error: ctx.t("Share_State_Error"),
    shareDefaultTitle: ctx.t("Gallery_Share_Default_Title"),
    shareDefaultText: ctx.t("Gallery_Share_Default_Text"),
    sharePrompt: ctx.t("Share_Copy_Link_Prompt"),
    imageBadge: ctx.t("Gallery_Badge_Label"),
    tagsLabel: ctx.t("Tags_Label"),
    engagementAria: ctx.t("Gallery_Engagement_Aria"),
  };

  return (
    <SitePage
      page_key="gallery"
      pathname="/gallery"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
      extra_globals={{
        baseUrl: "gallery-comments",
        idType: "gallery_id",
      }}
    >
      <div className="gallery-search-shell">
        <Searchbar base_url="/gallery" random_tags={random_tags} locale={ctx.locale} />
      </div>
      <section id="gallery" className="lazy-reveal">
        <div className="gallery-shell">
          <div className="gallery-header">
            <div className="gallery-header__copy">
              <span className="gallery-header__badge">
                <ion-icon name="images-outline" />
                {ctx.t("Gallery_Channel_Badge")}
              </span>
              <h1 className="gallery-header__title">{ctx.t("Gallery")}</h1>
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

          <GalleryGrid items={gallery_items} labels={gallery_labels} />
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
