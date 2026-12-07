import { SitePage } from "@/components/site/SitePage";
import { DonationContent } from "@/components/site/DonationContent";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { record_page_visit } from "@/lib/visit-tracking";

export async function generateMetadata() {
  const ctx = await get_page_context("/donation", "pages.donation");
  return seo_metadata(ctx.seo);
}

export default async function DonationPage() {
  record_page_visit("/donation");
  const ctx = await get_page_context("/donation", "pages.donation");

  return (
    <SitePage
      page_key="donation"
      pathname="/donation"
      site={ctx.site}
      domains={ctx.domains}
      locale={ctx.locale}
      seo={ctx.seo}
    >
      <DonationContent
        header={ctx.t("donation_header")}
        message={ctx.t("donation_message")}
      />
    </SitePage>
  );
}
