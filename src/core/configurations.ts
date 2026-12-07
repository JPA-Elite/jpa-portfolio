export const IMAGE_PATH = "/static/images/";
export const DOCUMENT_PATH = "/static/documents/";
export const JSON_PATH = "/static/json/";
export const ADMIN_ASSET_PATH = "/static/admin/";

export const PROFILE_IMAGE = `${IMAGE_PATH}1x1_the_eys_will_move_and_also_its_m.webp`;
export const PROFILE_IMAGE_GIF = `${IMAGE_PATH}08a08500-b5ae-41da-9c7c-d99b34a4dc2c_video.gif`;
export const RESUME_PDF = `${DOCUMENT_PATH}joshua_algadipe.pdf`;
export const CHAT_ICON = `${IMAGE_PATH}chat.webp`;
export const NO_PROJECT_IMAGE = `${IMAGE_PATH}no-project.webp`;
export const EN_FLAG_IMAGE = `${IMAGE_PATH}en_flag.webp`;
export const PH_FLAG_IMAGE = `${IMAGE_PATH}ph_flag.webp`;
export const ADMIN_LOGO_IMAGE = `${ADMIN_ASSET_PATH}assets/img/AdminLTELogo.png`;
export const GALLERY_JSON_PATH = `${JSON_PATH}gallery.json`;
export const VLOG_JSON_PATH = `${JSON_PATH}vlog.json`;

export const LANGUAGES = {
  en: "English",
  ceb: "Cebuano",
  fr: "French",
  fil_PH: "Tagalog",
} as const;

export const BABEL_DEFAULT_LOCALE = "en";
export const EN_LOCALE = "en";
export const CEB_LOCALE = "ceb";
export const FR_LOCALE = "fr";
export const TL_LOCALE = "fil_PH";

export type LocaleKey = keyof typeof LANGUAGES;

export const LOCALE_COOKIE = "lang";

const LANGUAGE_KEYS = Object.keys(LANGUAGES) as LocaleKey[];

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace("-", "_");
}

function matchLanguage(tag: string): LocaleKey | null {
  const normalized = normalizeTag(tag);
  if (!normalized) {
    return null;
  }
  const base = normalized.split("_")[0];
  if (base === "fil" || normalized === "tl" || base === "tl") {
    return "fil_PH";
  }
  if (base === "ceb") {
    return "ceb";
  }
  if (base === "fr") {
    return "fr";
  }
  if (base === "en") {
    return "en";
  }
  return null;
}

export function bestLanguageMatch(acceptLanguage: string | null | undefined): LocaleKey | null {
  if (!acceptLanguage) {
    return null;
  }
  const candidates = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((param) => param.trim().startsWith("q="));
      const quality = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return { tag: tag.trim(), quality: Number.isNaN(quality) ? 0 : quality };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality);

  for (const candidate of candidates) {
    const matched = matchLanguage(candidate.tag);
    if (matched) {
      return matched;
    }
  }
  return null;
}

export function resolveLocale(
  cookieValue: string | null | undefined,
  acceptLanguage?: string | null,
): LocaleKey {
  const cookieMatch = matchLanguage(String(cookieValue ?? ""));
  if (cookieMatch) {
    return cookieMatch;
  }
  return bestLanguageMatch(acceptLanguage) ?? BABEL_DEFAULT_LOCALE;
}

export const SortOrder = {
  ASC: 1,
  DESC: -1,
} as const;

export type SortOrderValue = (typeof SortOrder)[keyof typeof SortOrder];

export const SortOrderStr = {
  ASC: "ASC",
  DESC: "DESC",
} as const;

export type SortOrderStrValue = (typeof SortOrderStr)[keyof typeof SortOrderStr];

export const HTTPMethod = {
  GET: "GET",
  POST: "POST",
  PUT: "PUT",
  DELETE: "DELETE",
  PATCH: "PATCH",
} as const;

export type HTTPMethodValue = (typeof HTTPMethod)[keyof typeof HTTPMethod];

export const HTTPStatus = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  MOVED_PERMANENTLY: 301,
  FOUND: 302,
  NOT_MODIFIED: 304,
  TEMPORARY_REDIRECT: 307,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
} as const;

export type HTTPStatusValue = (typeof HTTPStatus)[keyof typeof HTTPStatus];

export function envBool(name: string, defaultValue: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === null || raw === "") {
    return defaultValue;
  }
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

export function envInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === null || raw === "") {
    return defaultValue;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}
