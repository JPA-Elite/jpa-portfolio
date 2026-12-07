import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { IonIconsLoader } from "@/components/site/IonIconsLoader";
import { MusicPageClient } from "@/components/site/MusicPageClient";
import { SeoJsonLd } from "@/components/site/SeoJsonLd";
import { get_page_context } from "@/lib/page-context";
import { seo_metadata } from "@/site/metadata";
import { record_page_visit } from "@/lib/visit-tracking";

export async function generateMetadata() {
  const ctx = await get_page_context("/music", "pages.music");
  return seo_metadata(ctx.seo);
}

export default async function MusicPage() {
  record_page_visit("/music");
  const ctx = await get_page_context("/music", "pages.music");

  return (
    <>
      <SeoJsonLd seo={ctx.seo} />
      <PageStyles page_key="music" />
      <IonIconsLoader />
      <MusicPageClient />
      <PageScripts page_key="music" />
    </>
  );
}
