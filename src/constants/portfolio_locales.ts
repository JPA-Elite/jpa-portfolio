export const KEY_PROJECT_LOCALES = ["en", "ceb", "fil_PH", "fr"] as const;

export type KeyProjectLocale = (typeof KEY_PROJECT_LOCALES)[number];
