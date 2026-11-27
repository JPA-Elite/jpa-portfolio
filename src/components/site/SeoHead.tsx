import type { PageSeo } from "@/site/seo";

export function SeoHead({ seo }: { seo: PageSeo }) {
  return (
    <>
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      {seo.keywords ? <meta name="keywords" content={seo.keywords} /> : null}
      <meta name="author" content={seo.author} />
      <meta name="robots" content={seo.robots} />
      {seo.canonical ? <link rel="canonical" href={seo.canonical} /> : null}
      <meta property="og:type" content={seo.og_type} />
      <meta property="og:site_name" content={seo.site_name} />
      <meta name="application-name" content={seo.site_name} />
      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      {seo.canonical ? <meta property="og:url" content={seo.canonical} /> : null}
      {seo.image ? (
        <>
          <meta property="og:image" content={seo.image} />
          <meta property="og:image:alt" content={seo.title} />
        </>
      ) : null}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      {seo.image ? (
        <>
          <meta name="twitter:image" content={seo.image} />
          <meta name="twitter:image:alt" content={seo.title} />
        </>
      ) : null}
      {seo.structured_data && Object.keys(seo.structured_data).length ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.structured_data) }}
        />
      ) : null}
    </>
  );
}
