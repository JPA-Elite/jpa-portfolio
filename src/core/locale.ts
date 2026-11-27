import { cookies, headers } from "next/headers";
import {
  BABEL_DEFAULT_LOCALE,
  LOCALE_COOKIE,
  resolveLocale,
  type LocaleKey,
} from "@/core/configurations";

export function locale_from_values(
  cookie_value: string | null | undefined,
  accept_language: string | null | undefined,
): LocaleKey {
  return resolveLocale(cookie_value, accept_language);
}

export async function get_locale(): Promise<LocaleKey> {
  const cookie_store = await cookies();
  const header_store = await headers();
  return locale_from_values(
    cookie_store.get(LOCALE_COOKIE)?.value,
    header_store.get("accept-language"),
  );
}

export async function get_locale_from_request(request: Request): Promise<LocaleKey> {
  const cookie_header = request.headers.get("cookie") ?? "";
  const cookie_value = cookie_header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE}=`))
    ?.slice(LOCALE_COOKIE.length + 1);
  return locale_from_values(cookie_value, request.headers.get("accept-language"));
}

export function default_locale(): LocaleKey {
  return BABEL_DEFAULT_LOCALE;
}
