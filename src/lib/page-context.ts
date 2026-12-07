import { cookies, headers } from "next/headers";
import { gettext } from "@/core/getText";
import { locale_from_values } from "@/core/locale";
import {
  current_site,
  get_domain_config,
  type DomainConfig,
  type SiteKind,
} from "@/site/domains";
import { page_seo_context, type PageSeo } from "@/site/seo";

export type PageContext = {
  locale: string;
  site: SiteKind;
  domains: DomainConfig;
  t: (msgid: string) => string;
  seo: PageSeo;
  pathname: string;
  host: string;
  protocol: string;
};

export async function get_page_context(
  pathname: string,
  endpoint: string,
  overrides?: Partial<PageSeo> | null,
): Promise<PageContext> {
  const header_store = await headers();
  const cookie_store = await cookies();
  const host = header_store.get("host") ?? "";
  const protocol = header_store.get("x-forwarded-proto") ?? "https";
  const locale = locale_from_values(
    cookie_store.get("lang")?.value,
    header_store.get("accept-language"),
  );
  const site = current_site(host);
  const domains = get_domain_config();
  const seo = page_seo_context(endpoint, site, overrides ?? null, {
    path: pathname,
    host,
    protocol,
    locale,
    domain_config: domains,
  });
  const t = (msgid: string) => gettext(msgid, locale);
  return { locale, site, domains, t, seo, pathname, host, protocol };
}
