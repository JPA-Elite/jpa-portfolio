import { SitePage } from "@/components/site/SitePage";
import { SURVEY_LINKS } from "@/constants/site";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { record_page_visit } from "@/lib/visit-tracking";

export async function generateMetadata() {
  const ctx = await get_page_context("/concern", "pages.concern");
  return seo_metadata(ctx.seo);
}

export default async function ConcernPage() {
  record_page_visit("/concern");
  const ctx = await get_page_context("/concern", "pages.concern");
  const form_url =
    ctx.site === "professional"
      ? SURVEY_LINKS.professional
      : SURVEY_LINKS.default;

  return (
    <SitePage
      page_key="concern"
      pathname="/concern"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
    >
      <section id="concern">
        <h1>{ctx.t("concern_header")}</h1>
        <p>{ctx.t("concern_feedback_message")}</p>
        <div className="concern-button">
          <a href={form_url} target="_blank" rel="noopener noreferrer">
            <button className="concern-btn">{ctx.t("concern_button")}</button>
          </a>
        </div>
      </section>
    </SitePage>
  );
}
