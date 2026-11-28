import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import bundles from "@/data/page-bundles.json";
import { minify_options } from "../../scripts/build-client";

type BundleEntry = string | { src: string; module?: boolean };

type BundleConfig = {
  common: { js?: BundleEntry[] };
  admin_common: { js?: BundleEntry[] };
  pages: Record<string, { js?: BundleEntry[]; standalone?: boolean }>;
};

const config = bundles as unknown as BundleConfig;
const client_root = path.join(process.cwd(), "src", "client");

const entry_src = (entry: BundleEntry): string => {
  return typeof entry === "string" ? entry : entry.src;
};

const entry_is_module = (entry: BundleEntry): boolean => {
  return typeof entry === "string" ? false : Boolean(entry.module);
};

const collect_classic_scripts = (): string[] => {
  const sources = new Set<string>();
  const groups: BundleEntry[][] = [
    config.common.js ?? [],
    config.admin_common.js ?? [],
    ...Object.values(config.pages).map((page) => page.js ?? []),
  ];
  for (const group of groups) {
    for (const entry of group) {
      if (!entry_is_module(entry)) {
        sources.add(entry_src(entry));
      }
    }
  }
  return [...sources].sort();
};

const source_path_for = (src: string): string | null => {
  if (!src.startsWith("js/")) {
    return null;
  }
  const file = path.join(client_root, src.slice(3).replace(/\.js$/, ".ts"));
  return fs.existsSync(file) ? file : null;
};

type Declaration = { name: string; kind: "var" | "lexical"; file: string };

const collect_declarations = (file: string, src: string): Declaration[] => {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf-8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const declarations: Declaration[] = [];
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      const is_var = (statement.declarationList.flags & ts.NodeFlags.Let) === 0 &&
        (statement.declarationList.flags & ts.NodeFlags.Const) === 0;
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          declarations.push({
            name: declaration.name.text,
            kind: is_var ? "var" : "lexical",
            file: src,
          });
        }
      }
      continue;
    }
    if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
      if (statement.name) {
        declarations.push({ name: statement.name.text, kind: "lexical", file: src });
      }
    }
  }
  return declarations;
};

const classic_scripts = collect_classic_scripts();
const classic_files = classic_scripts
  .map((src) => ({ src, file: source_path_for(src) }))
  .filter((item): item is { src: string; file: string } => item.file !== null);

describe("classic client scripts", () => {
  it("never use module syntax", () => {
    const offenders: string[] = [];
    for (const { src, file } of classic_files) {
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf-8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS
      );
      const has_module_syntax = source.statements.some(
        (statement) => ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)
      );
      if (has_module_syntax) {
        offenders.push(src);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("never declare the same top level name twice", () => {
    const by_name = new Map<string, Declaration[]>();
    for (const { src, file } of classic_files) {
      for (const declaration of collect_declarations(file, src)) {
        const list = by_name.get(declaration.name) ?? [];
        list.push(declaration);
        by_name.set(declaration.name, list);
      }
    }
    const conflicts = [...by_name.entries()]
      .filter(([, declarations]) => declarations.length > 1)
      .filter(([, declarations]) => declarations.some((item) => item.kind === "lexical"))
      .map(([name, declarations]) => `${name}: ${declarations.map((item) => item.file).join(", ")}`);
    expect(conflicts).toEqual([]);
  });

  it("never mangles top level identifiers", () => {
    const production = minify_options(true);
    expect(production.minifyIdentifiers).toBe(false);
    expect(production.minifyWhitespace).toBe(true);
    expect(production.minifySyntax).toBe(true);
  });

  it("keeps development output readable", () => {
    const development = minify_options(false);
    expect(development.minifyWhitespace).toBe(false);
    expect(development.minifySyntax).toBe(false);
    expect(development.minifyIdentifiers).toBe(false);
  });
});
