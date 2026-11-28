import fs from "node:fs";
import path from "node:path";

export type BundleEntry = string | { src: string; module?: boolean };

export type BundlePage = {
  css?: string[];
  js?: BundleEntry[];
  admin?: boolean;
  standalone?: boolean;
};

export type BundleConfig = {
  routes: Record<string, string>;
  default: string;
  common: { head_css?: string[]; tail_css?: string[]; js?: BundleEntry[] };
  admin_common: { head_css?: string[]; tail_css?: string[]; js?: BundleEntry[] };
  pages: Record<string, BundlePage>;
};

export type ScriptEntry = { src: string; module: boolean };

export const bundle_config_path = path.resolve(process.cwd(), "src", "data", "page-bundles.json");

export const read_bundle_config = (): BundleConfig => {
  return JSON.parse(fs.readFileSync(bundle_config_path, "utf-8")) as BundleConfig;
};

export const page_keys = (config: BundleConfig): string[] => {
  return Object.keys(config.pages).sort();
};

export const bundle_key_for_page = (config: BundleConfig, page_key: string): string => {
  return page_key in config.pages ? page_key : config.default;
};

export const styles_for_page = (config: BundleConfig, page_key: string): string[] => {
  const key = bundle_key_for_page(config, page_key);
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
};

export const scripts_for_page = (config: BundleConfig, page_key: string): ScriptEntry[] => {
  const key = bundle_key_for_page(config, page_key);
  const page = config.pages[key] ?? {};
  const common = page.admin ? config.admin_common : config.common;
  const entries = page.standalone ? [...(page.js ?? [])] : [...(common.js ?? []), ...(page.js ?? [])];
  return entries
    .map((entry) => {
      if (typeof entry === "string") {
        return { src: entry, module: false };
      }
      return { src: entry.src ?? "", module: Boolean(entry.module) };
    })
    .filter((entry) => Boolean(entry.src));
};

const import_rule_pattern = /^\s*@import\s*(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;\s*/gm;
const charset_rule_pattern = /^\s*@charset\s+("[^"]*"|'[^']*')\s*;\s*/gm;
const bom_pattern = /^\uFEFF/;

export const merge_css = (parts: string[]): string => {
  const imports: string[] = [];
  const bodies: string[] = [];
  let charset = "";
  for (const part of parts) {
    const text = part.replace(bom_pattern, "");
    const charset_match = text.match(charset_rule_pattern);
    if (charset_match && !charset) {
      const value = charset_match[0].replace(/@charset\s+/, "").replace(/;\s*$/, "").trim();
      charset = `@charset ${value};`;
    }
    const rules = text.replace(charset_rule_pattern, "").match(import_rule_pattern) ?? [];
    for (const rule of rules) {
      const normalized = rule.trim();
      if (!imports.includes(normalized)) {
        imports.push(normalized);
      }
    }
    const body = text.replace(charset_rule_pattern, "").replace(import_rule_pattern, "").trim();
    if (body) {
      bodies.push(body);
    }
  }
  return [...(charset ? [charset] : []), ...imports, ...bodies].join("\n");
};

export const module_entry_source = (sources: string[]): string => {
  return sources.map((src) => `import ${JSON.stringify(`./${src}`)};`).join("\n");
};

export const dedupe = (values: string[]): string[] => {
  return [...new Set(values)];
};
