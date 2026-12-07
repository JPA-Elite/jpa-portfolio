import type { PageSeo } from "@/site/seo";

export function SeoJsonLd({ seo }: { seo: PageSeo }) {
  if (!seo.structured_data || !Object.keys(seo.structured_data).length) {
    return null;
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.structured_data) }}
    />
  );
}
