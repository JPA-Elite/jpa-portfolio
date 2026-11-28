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

const resolve_asset = (sources: Record<string, string>, src: string): string => sources[src] ?? src;

export function bundle_key_for_page(page_key: string): string {
  const page = config.pages[page_key];
  return page ? page_key : config.default;
}

function style_sources(key: string): string[] {
  const page = config.pages[key] ?? {};
  if (page.standalone) {
    return [...(page.css ?? [])];
  }
  const common = page.admin ? config.admin_common : config.common;
  return [
    ...(common.head_css ?? []),
    ...(page.css ?? []),
    ...(common.tail_css ?? []),
  ];
}

function script_sources(key: string): ScriptSource[] {
  const page = config.pages[key] ?? {};
  const common = page.admin ? config.admin_common : config.common;
  const sources = page.standalone ? [...(page.js ?? [])] : [...(common.js ?? []), ...(page.js ?? [])];
  return sources
    .map((entry) => {
      if (typeof entry === "string") {
        return { src: entry, module: false };
      }
      return { src: entry.src ?? "", module: Boolean(entry.module) };
    })
    .filter((entry) => Boolean(entry.src));
}

export function resolve_styles(page_key: string, sources: Record<string, string>): string[] {
  const key = bundle_key_for_page(page_key);
  const list = style_sources(key);
  const bundle = sources[`css/bundles/${key}.css`];
  if (!bundle) {
    return list.map((src) => resolve_asset(sources, src));
  }
  return [...list.filter((src) => !sources[src]).map((src) => resolve_asset(sources, src)), bundle];
}

export function resolve_scripts(page_key: string, sources: Record<string, string>): ScriptSource[] {
  const key = bundle_key_for_page(page_key);
  const list = script_sources(key);
  const bundle = sources[`js/bundles/${key}.js`];
  if (!bundle) {
    return list.map((entry) => ({ src: resolve_asset(sources, entry.src), module: entry.module }));
  }
  return [
    ...list
      .filter((entry) => !sources[entry.src])
      .map((entry) => ({ src: resolve_asset(sources, entry.src), module: entry.module })),
    { src: bundle, module: false },
  ];
}

export function bundle_styles(page_key: string): string[] {
  return resolve_styles(page_key, assets);
}

export function bundle_scripts(page_key: string): ScriptSource[] {
  return resolve_scripts(page_key, assets);
}
