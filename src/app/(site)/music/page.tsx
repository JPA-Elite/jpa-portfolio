import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { IonIconsLoader } from "@/components/site/IonIconsLoader";
import { MusicPageClient } from "@/components/site/MusicPageClient";
import { SeoHead } from "@/components/site/SeoHead";
import { get_page_context } from "@/lib/page-context";
import { record_page_visit } from "@/lib/visit-tracking";

export default async function MusicPage() {
  record_page_visit("/music");
  const ctx = await get_page_context("/music", "pages.music");

  return (
    <>
      <SeoHead seo={ctx.seo} />
      <PageStyles page_key="music" />
      <IonIconsLoader />
      <MusicPageClient />
      <PageScripts page_key="music" />
    </>
  );
}
