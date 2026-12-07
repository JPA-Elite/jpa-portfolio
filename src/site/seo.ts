import { RESUME_PDF } from "@/core/configurations";
import {
  PROFESSIONAL_PERSONAL_PATHS,
  SITE_PROFESSIONAL,
  SITE_SOCIAL,
  current_site,
  get_domain_config,
  type DomainConfig,
  type SiteKind,
} from "@/site/domains";

export const PROFESSIONAL = SITE_PROFESSIONAL;
export const SOCIAL = SITE_SOCIAL;

export const SITE_NAME = "JPAStack";
export const AUTHOR = "Joshua Algadipe";
export const SITE_ALTERNATE_NAMES = [
  "Joshua Algadipe",
  "Joshua Algadipe Portfolio",
  "Joshua Algadipe Resume",
  "Joshua Algadipe Professional",
  "JPAStack Portfolio",
  "jpastack.com",
];
export const SITE_JOB_TITLE = "Software Engineer";
export const SITE_EMAIL = "algadipej962@gmail.com";
export const SITE_COUNTRY = "PH";
export const SITE_PROFILES = [
  "https://github.com/JPA-Elite",
  "https://www.linkedin.com/in/joshua-algadipe-53933924b/",
  "https://www.facebook.com/profile.php?id=100017724583212",
];
export const SITE_KNOWS_ABOUT = [
  "Software engineering",
  "Python",
  "Flask",
  "JavaScript",
  "TypeScript",
  "Node.js",
  "MongoDB",
  "REST APIs",
  "Docker",
];
export const SITE_DESCRIPTION =
  "Joshua Algadipe is a software engineer building reliable web applications, " +
  "APIs, and product features from idea to deployment.";
export const RESUME_DOCUMENT_NAME = "Joshua Algadipe Resume";
export const DEFAULT_OG_IMAGE = "images/1x1_the_eys_will_move_and_also_its_m.webp";
export const DEFAULT_ROBOTS = "index,follow";
export const NOINDEX_ROBOTS = "noindex,nofollow";

export const PROFESSIONAL_EXCLUDED_PAGES = new Set(
  Array.from(PROFESSIONAL_PERSONAL_PATHS).map((path) => path.replace(/^\//, "")),
);

export const SHARED_CANONICAL_PAGES = new Set([
  "portfolio",
  "gallery",
  "build",
  "app_details",
]);

type SeoDefaults = {
  title: string;
  description: string;
  keywords: string;
};

type PageSeoEntry = Partial<SeoDefaults> & {
  robots?: string;
  [site: string]: Partial<SeoDefaults> | string | undefined;
};

export const SITE_DEFAULTS: Record<string, SeoDefaults> = {
  [PROFESSIONAL]: {
    title: "Joshua Algadipe — Software Engineer Portfolio & Resume",
    description:
      "Joshua Algadipe — software engineer portfolio and resume. Selected projects, " +
      "technical skills, professional experience, and contact details.",
    keywords:
      "Joshua Algadipe, Joshua Algadipe Portfolio, Joshua Algadipe Resume, " +
      "Joshua Algadipe Professional, software engineer, full stack developer, " +
      "backend developer, Python developer, software portfolio",
  },
  [SOCIAL]: {
    title: "Joshua Algadipe | Personal Portfolio",
    description:
      "Explore the portfolio of Joshua Algadipe — projects, technical skills, " +
      "experience, photos, vlogs, and the work he is building.",
    keywords: "Joshua Algadipe, personal portfolio, blog, vlog, gallery, music, projects",
  },
};

export const PAGE_SEO: Record<string, PageSeoEntry> = {
  portfolio: {
    [PROFESSIONAL]: {
      title: "Joshua Algadipe Portfolio & Resume | Software Engineer",
      description:
        "Joshua Algadipe is a software engineer. Browse his portfolio, resume, " +
        "selected projects, technical skills, and ways to get in touch.",
      keywords:
        "Joshua Algadipe, Joshua Algadipe Portfolio, Joshua Algadipe Resume, " +
        "Joshua Algadipe Professional, software engineer portfolio, " +
        "full stack developer, hire software engineer",
    },
    [SOCIAL]: {
      title: "Joshua Algadipe Portfolio | Personal Projects & Stories",
      description:
        "Explore the portfolio of Joshua Algadipe — selected projects, technical " +
        "skills, professional experience, photos, vlogs, and favorite music.",
      keywords:
        "Joshua Algadipe, Joshua Algadipe Portfolio, personal portfolio, blog, " +
        "vlog, gallery, music, projects",
    },
  },
  gallery: {
    [PROFESSIONAL]: {
      title: "Gallery | Joshua Algadipe — Software Engineer",
      description:
        "A visual look at the work and world of Joshua Algadipe, a software " +
        "engineer — project moments, events, and everyday scenes.",
      keywords:
        "Joshua Algadipe gallery, software engineer portfolio, project photos, " +
        "developer portfolio",
    },
    [SOCIAL]: {
      title: "Photo Gallery | Joshua Algadipe",
      description:
        "Browse the personal photo gallery of Joshua Algadipe, featuring everyday " +
        "moments, travels, events, and creative shots.",
      keywords: "photo gallery, Joshua Algadipe photos, personal photos, travel, events",
    },
  },
  vlog: {
    [SOCIAL]: {
      title: "Vlogs & Stories | Joshua Algadipe",
      description:
        "Watch vlogs from Joshua Algadipe about life, experiences, and the stories " +
        "behind the projects. Personal updates, insights, and moments.",
      keywords: "Joshua Algadipe vlog, personal vlog, life stories, video blog",
    },
  },
  music: {
    [SOCIAL]: {
      title: "My Favorite Music Playlist | Joshua Algadipe",
      description:
        "Explore Joshua Algadipe's favorite music playlist — a curated mix of " +
        "tracks that inspire, motivate, and shape his day.",
      keywords: "favorite music playlist, Joshua Algadipe music, songs, playlist",
    },
  },
  concern: {
    [SOCIAL]: {
      title: "Share a Concern | Joshua Algadipe",
      description:
        "Have a thought, question, or concern? Reach out to Joshua Algadipe " +
        "directly through this page and start a conversation.",
      keywords: "contact Joshua Algadipe, concerns, feedback, questions, message",
    },
  },
  donation: {
    [SOCIAL]: {
      title: "Support Joshua Algadipe's Work",
      description:
        "Support the creative and personal projects of Joshua Algadipe with a " +
        "donation. Your contribution helps keep the work going.",
      keywords: "donate, support Joshua Algadipe, contribution, projects",
    },
  },
  build: {
    [PROFESSIONAL]: {
      title: "Hire Me | Book a Project — Joshua Algadipe",
      description:
        "Book a project, consultation, or build session with Joshua Algadipe. " +
        "Share your requirements and schedule a time to discuss your software idea.",
      keywords:
        "hire software engineer, book developer, project consultation, " +
        "Joshua Algadipe",
    },
    [SOCIAL]: {
      title: "Build With Me | Joshua Algadipe",
      description:
        "Have an idea? Book a build session or appointment with Joshua Algadipe " +
        "and let's turn it into something real.",
      keywords: "book appointment, build session, Joshua Algadipe, collaboration",
    },
  },
  app_details: {
    title: "Built Apps — Joshua Algadipe",
    description: "Explore apps built by Joshua Algadipe.",
    keywords: "Joshua Algadipe apps, built apps, software downloads",
  },
  add_portfolio: {
    title: "Add Portfolio Entry — Joshua Algadipe",
    description: "Internal form for adding portfolio entries.",
    keywords: "",
    robots: NOINDEX_ROBOTS,
  },
  visitors: {
    title: "Device-Info Visits — Joshua Algadipe",
    description: "Internal visit log.",
    keywords: "",
    robots: NOINDEX_ROBOTS,
  },
};

export const ENDPOINT_PAGE_KEYS: Record<string, string> = {
  "pages.index": "portfolio",
  "pages.portfolio": "portfolio",
  "pages.gallery": "gallery",
  "pages.vlog": "vlog",
  "pages.music": "music",
  "pages.concern": "concern",
  "pages.donation": "donation",
  "pages.booking": "build",
  "pages.built_app_details": "app_details",
  "pages.add_portfolio_form": "add_portfolio",
  "pages.visitors": "visitors",
};

export type PageSeo = {
  title: string;
  description: string;
  keywords: string;
  author: string;
  robots: string;
  og_type: string;
  site_name: string;
  site: string;
  page: string;
  locale: string;
  canonical?: string;
  image?: string;
  structured_data?: Record<string, unknown>;
};

export type SeoRequestContext = {
  path?: string;
  host?: string | null;
  protocol?: string | null;
  locale?: string | null;
  domain_config?: DomainConfig;
};

export function site_variant(site?: SiteKind | null): string {
  const resolved = site ?? SITE_PROFESSIONAL;
  return resolved === SITE_PROFESSIONAL ? PROFESSIONAL : SOCIAL;
}

export function page_key_for_endpoint(endpoint?: string | null): string {
  return ENDPOINT_PAGE_KEYS[endpoint ?? ""] ?? "";
}

export function resolve_page_seo(
  endpoint?: string | null,
  site?: SiteKind | null,
  overrides?: Partial<PageSeo> | null,
): PageSeo {
  const variant = site_variant(site);
  const page_key = page_key_for_endpoint(endpoint);
  const meta: PageSeo = {
    title: "",
    description: "",
    keywords: "",
    author: AUTHOR,
    robots: DEFAULT_ROBOTS,
    og_type: "website",
    site_name: SITE_NAME,
    site: variant,
    page: page_key,
    locale: "en",
  };
  Object.assign(meta, SITE_DEFAULTS[variant]);
  const page_entry = page_key ? PAGE_SEO[page_key] ?? {} : {};
  if ("title" in page_entry) {
    Object.assign(meta, page_entry);
  } else {
    Object.assign(
      meta,
      (page_entry[variant] as Partial<SeoDefaults>) ??
        (page_entry[SOCIAL] as Partial<SeoDefaults>) ??
        {},
    );
  }
  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== null && value !== undefined) {
        (meta as Record<string, unknown>)[key] = value;
      }
    }
  }
  if (variant === PROFESSIONAL && PROFESSIONAL_EXCLUDED_PAGES.has(page_key)) {
    meta.robots = NOINDEX_ROBOTS;
    meta.canonical = "";
  }
  return meta;
}

function request_site_host(cfg: DomainConfig, site: SiteKind): string {
  if (site === SITE_PROFESSIONAL) {
    return cfg.professional_domain || cfg.landing_domain || "";
  }
  if (site === SITE_SOCIAL) {
    return cfg.social_domain || cfg.landing_domain || "";
  }
  if (site === "landing") {
    return cfg.landing_domain || "";
  }
  return "";
}

function canonical_base(variant: string, ctx?: SeoRequestContext): string {
  const cfg = ctx?.domain_config ?? get_domain_config();
  const site = (variant === PROFESSIONAL ? SITE_PROFESSIONAL : SITE_SOCIAL) as SiteKind;
  let host = request_site_host(cfg, site);
  if (!host) {
    if (variant === PROFESSIONAL) {
      host = cfg.professional_domain || cfg.landing_domain || "";
    } else {
      host = cfg.social_domain || cfg.landing_domain || "";
    }
  }
  if (host) {
    return `https://${host}`;
  }
  const request_host = String(ctx?.host ?? "").trim();
  if (request_host) {
    const protocol = String(ctx?.protocol ?? "https").trim().toLowerCase() || "https";
    return `${protocol}://${request_host}`.replace(/\/+$/, "");
  }
  return "";
}

function absolute(variant: string, value: unknown, ctx?: SeoRequestContext): string {
  const text = String(value ?? "").trim();
  if (!text) {
    return "";
  }
  if (text.startsWith("http://") || text.startsWith("https://") || text.startsWith("//")) {
    return text;
  }
  if (text.startsWith("/")) {
    return `${canonical_base(variant, ctx)}${text}`;
  }
  return text;
}

export function site_structured_data(
  meta: PageSeo,
  ctx?: SeoRequestContext,
): Record<string, unknown> {
  if (meta.robots === NOINDEX_ROBOTS) {
    return {};
  }
  let base = "";
  if (meta.canonical) {
    try {
      base = new URL(meta.canonical).origin;
    } catch {
      base = "";
    }
  }
  if (!base) {
    base = (canonical_base(meta.site, ctx) || "").replace(/\/+$/, "");
  }
  if (!base) {
    return {};
  }
  const professional_base = (canonical_base(PROFESSIONAL, ctx) || base).replace(/\/+$/, "");
  const profile_url = `${professional_base}/portfolio`;
  const site_id = `${base}/#website`;
  const person_id = `${professional_base}/#person`;
  const page_url = (meta.canonical || `${base}/`).replace(/\/+$/, "") || `${base}/`;
  const image = meta.image;
  const resume_url = absolute(PROFESSIONAL, RESUME_PDF, ctx);
  const language = (meta.locale || "en").replace("_", "-");
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": person_id,
    name: AUTHOR,
    alternateName: ["Joshua Algadipe", "Joshua P. Algadipe"],
    url: profile_url,
    mainEntityOfPage: profile_url,
    jobTitle: SITE_JOB_TITLE,
    description: SITE_DESCRIPTION,
    email: SITE_EMAIL,
    knowsAbout: SITE_KNOWS_ABOUT,
    sameAs: SITE_PROFILES,
    address: {
      "@type": "PostalAddress",
      addressCountry: SITE_COUNTRY,
    },
    hasOccupation: {
      "@type": "Occupation",
      name: SITE_JOB_TITLE,
      occupationalCategory: "Software Developers",
    },
  };
  if (image) {
    person.image = image;
  }
  const website = {
    "@type": "WebSite",
    "@id": site_id,
    url: `${base}/`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    description: SITE_DESCRIPTION,
    inLanguage: language,
    publisher: { "@id": person_id },
  };
  const page_type =
    meta.page === "portfolio"
      ? "ProfilePage"
      : ["gallery", "vlog", "music"].includes(meta.page)
        ? "CollectionPage"
        : meta.page === "concern"
          ? "ContactPage"
          : "WebPage";
  const page: Record<string, unknown> = {
    "@type": page_type,
    "@id": `${page_url}#page`,
    url: page_url,
    name: meta.title || `${AUTHOR} Portfolio`,
    description: meta.description || SITE_DESCRIPTION,
    inLanguage: language,
    isPartOf: { "@id": site_id },
    about: { "@id": person_id },
  };
  if (meta.page === "portfolio") {
    page.mainEntity = { "@id": person_id };
  }
  const graph: Record<string, unknown>[] = [website, person, page];
  if (resume_url) {
    graph.push({
      "@type": "DigitalDocument",
      "@id": `${professional_base}/#resume`,
      name: RESUME_DOCUMENT_NAME,
      description: `Resume of ${AUTHOR}, software engineer.`,
      url: resume_url,
      encodingFormat: "application/pdf",
      about: { "@id": person_id },
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

export function page_seo_context(
  endpoint?: string | null,
  site?: SiteKind | null,
  overrides?: Partial<PageSeo> | null,
  ctx?: SeoRequestContext,
): PageSeo {
  const initial = resolve_page_seo(endpoint, site, overrides);
  const canonical_site =
    initial.site === SOCIAL && SHARED_CANONICAL_PAGES.has(initial.page)
      ? PROFESSIONAL
      : initial.site;
  const meta =
    canonical_site === initial.site
      ? initial
      : resolve_page_seo(endpoint, canonical_site as SiteKind, overrides);
  meta.locale = ctx?.locale || meta.locale || "en";
  let path = ctx?.path ?? "";
  if (!path && meta.page) {
    path = meta.page === "portfolio" ? "/portfolio" : "";
  }
  if (meta.canonical === undefined) {
    meta.canonical = path ? `${canonical_base(canonical_site, ctx)}${path}` : "";
  }
  let image = meta.image;
  if (!image) {
    image = `/static/${DEFAULT_OG_IMAGE}`;
  }
  meta.image = absolute(meta.site, image, ctx);
  meta.structured_data = site_structured_data(meta, ctx);
  return meta;
}
