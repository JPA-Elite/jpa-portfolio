import type { Metadata } from "next";
import type { PageSeo } from "@/site/seo";

const OPEN_GRAPH_LOCALES: Record<string, string> = {
  en: "en_US",
  fr: "fr_FR",
  ceb: "ceb_PH",
  fil_PH: "fil_PH",
};

const MAX_DESCRIPTION = 160;
const DEFAULT_OG_FILE = "1x1_the_eys_will_move_and_also_its_m.webp";

function keyword_list(value: string): string[] {
  return value
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function description_text(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= MAX_DESCRIPTION) {
    return text;
  }
  const cut = text.slice(0, MAX_DESCRIPTION - 1);
  const last_space = cut.lastIndexOf(" ");
  const trimmed = (last_space > 100 ? cut.slice(0, last_space) : cut).replace(
    /[.,;:!?\-–—\s]+$/,
    "",
  );
  return `${trimmed}…`;
}

export function seo_metadata(seo: PageSeo): Metadata {
  const keywords = keyword_list(seo.keywords);
  const description = description_text(seo.description);
  const og_image = seo.image
    ? {
        url: seo.image,
        alt: seo.title,
        ...(seo.image.includes(DEFAULT_OG_FILE)
          ? { width: 1024, height: 1024, type: "image/webp" }
          : {}),
      }
    : undefined;

  return {
    title: seo.title,
    description,
    keywords: keywords.length ? keywords : undefined,
    authors: [{ name: seo.author }],
    applicationName: seo.site_name,
    creator: seo.author,
    publisher: seo.site_name,
    robots: seo.robots,
    alternates: seo.canonical ? { canonical: seo.canonical } : undefined,
    openGraph: {
      type: seo.og_type === "article" ? "article" : "website",
      siteName: seo.site_name,
      title: seo.title,
      description,
      url: seo.canonical || undefined,
      locale: OPEN_GRAPH_LOCALES[seo.locale] ?? OPEN_GRAPH_LOCALES.en,
      images: og_image ? [og_image] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description,
      images: seo.image ? [seo.image] : undefined,
    },
  };
}
