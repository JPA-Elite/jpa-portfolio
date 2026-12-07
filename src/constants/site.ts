export const SITE_NAME = "JPAStack";
export const SITE_AUTHOR = "Joshua Algadipe";
export const SITE_AUTHOR_FULL = "Joshua P. Algadipe";
export const SITE_EMAIL = "algadipej962@gmail.com";
export const SITE_PHONE_DISPLAY = "0931 912 7640";
export const SITE_PHONE_HREF = "tel:+639319127640";
export const SITE_JOB_TITLE = "Software Engineer";
export const SITE_COUNTRY = "PH";
export const SITE_FACEBOOK_NAME = "Joshua Algadipe";
export const SITE_LINKEDIN_HANDLE = "in/joshua-algadipe";
export const SITE_GITHUB_HANDLE = "JPA-Elite";

export const SITE_LINKS = {
  github: "https://github.com/JPA-Elite",
  linkedin: "https://www.linkedin.com/in/joshua-algadipe-53933924b/",
  facebook: "https://www.facebook.com/profile.php?id=100017724583212",
} as const;

export const SITE_PROFILES = [SITE_LINKS.github, SITE_LINKS.linkedin, SITE_LINKS.facebook];

export const SURVEY_LINKS = {
  default: "https://forms.gle/QV5kHc3STEFDFUYf9",
  professional: "https://forms.gle/5UqVgzzxgkJS11Qj9",
} as const;

const BRAND_DOMAIN = {
  local: "jpastack.local",
  production: "jpastack.com",
} as const;

function subdomain(prefix: string, base: string): string {
  return `${prefix}.${base}`;
}

export const SITE_DOMAINS = {
  landing: BRAND_DOMAIN,
  professional: {
    local: subdomain("professional", BRAND_DOMAIN.local),
    production: subdomain("professional", BRAND_DOMAIN.production),
  },
  social: {
    local: subdomain("social", BRAND_DOMAIN.local),
    production: subdomain("social", BRAND_DOMAIN.production),
  },
  admin: {
    local: subdomain("config", BRAND_DOMAIN.local),
    production: subdomain("config", BRAND_DOMAIN.production),
  },
} as const;

export const SITE_LOCAL_HOST_GLOB = `*.${BRAND_DOMAIN.local}`;

export const SITE_METADATA_BASE = `https://${SITE_DOMAINS.landing.production}`;

export const DEV_ORIGIN_HOSTS = [
  "127.0.0.1",
  "[::1]",
  ...Object.values(SITE_DOMAINS).flatMap((domain) => [domain.local, domain.production]),
];
