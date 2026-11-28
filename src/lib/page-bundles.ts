import bundles from "@/data/page-bundles.json";
import asset_manifest from "@/data/asset-manifest.json";

type BundleEntry = string | { src: string; module?: boolean };

type BundlePage = {
  css?: string[];
  js?: BundleEntry[];
  admin?: boolean;
  standalone?: boolean;
};

type BundleConfig = {
  routes: Record<string, string>;
  default: string;
  common: { head_css?: string[]; tail_css?: string[]; js?: BundleEntry[] };
  admin_common: { head_css?: string[]; tail_css?: string[]; js?: BundleEntry[] };
  pages: Record<string, BundlePage>;
};

const config = bundles as unknown as BundleConfig;
const assets = asset_manifest as Record<string, string>;

export type ScriptSource = { src: string; module: boolean };

const resolve_asset = (src: string): string => assets[src] ?? src;

export function bundle_key_for_page(page_key: string): string {
  const page = config.pages[page_key];
  return page ? page_key : config.default;
}

export function bundle_styles(page_key: string): string[] {
  const key = bundle_key_for_page(page_key);
  const page = config.pages[key] ?? {};
  if (page.standalone) {
    return [...(page.css ?? [])].map(resolve_asset);
  }
  const common = page.admin ? config.admin_common : config.common;
  return [
    ...(common.head_css ?? []),
    ...(page.css ?? []),
    ...(common.tail_css ?? []),
  ].map(resolve_asset);
}

export function bundle_scripts(page_key: string): ScriptSource[] {
  const key = bundle_key_for_page(page_key);
  const page = config.pages[key] ?? {};
  const common = page.admin ? config.admin_common : config.common;
  const sources = page.standalone ? [...(page.js ?? [])] : [...(common.js ?? []), ...(page.js ?? [])];
  return sources
    .map((entry) => {
      if (typeof entry === "string") {
        return { src: resolve_asset(entry), module: false };
      }
      return { src: resolve_asset(entry.src ?? ""), module: Boolean(entry.module) };
    })
    .filter((entry) => Boolean(entry.src));
}
