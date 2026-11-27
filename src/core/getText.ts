import { catalogs } from "@/constants/catalogs";

export function gettext(msgid: string, locale = "en"): string {
  const catalog = catalogs[locale] ?? catalogs.en ?? {};
  const translated = catalog[msgid];
  if (typeof translated === "string" && translated.length > 0) {
    return translated;
  }
  return msgid;
}

export function createTranslator(locale = "en"): (msgid: string) => string {
  return (msgid: string) => gettext(msgid, locale);
}
