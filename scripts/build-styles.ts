import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as sass from "sass";
import {
  hashed_rel_path,
  hash_contents,
  write_asset_entries,
} from "./asset-manifest";
import {
  dedupe,
  merge_css,
  page_keys,
  read_bundle_config,
  styles_for_page,
} from "./page-bundles";

const staticRoot = path.resolve(process.cwd(), "public", "static");
const sourceRoot = path.resolve(staticRoot, "scss");
const outputRoot = path.resolve(staticRoot, "css");
const manifestPath = path.resolve(outputRoot, ".scss-manifest.json");

const toPosix = (value: string): string => value.split(path.sep).join("/");

const error_message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const walkScss = (dir: string, callback: (filePath: string) => void): void => {
  if (!fs.existsSync(dir)) {
    return;
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkScss(fullPath, callback);
      continue;
    }
    callback(fullPath);
  }
};

const isEntry = (filePath: string): boolean => {
  return (
    path.extname(filePath).toLowerCase() === ".scss" &&
    !path.basename(filePath).startsWith("_")
  );
};

export const collectStyleEntries = (): string[] => {
  const entries: string[] = [];
  walkScss(sourceRoot, (filePath) => {
    if (!isEntry(filePath)) {
      return;
    }
    entries.push(toPosix(path.relative(sourceRoot, filePath)));
  });
  return entries.sort();
};

const readManifest = (): string[] => {
  if (!fs.existsSync(manifestPath)) {
    return [];
  }
  try {
    const data: unknown = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    return Array.isArray(data) ? (data as string[]) : [];
  } catch {
    return [];
  }
};

const removeStaleOutputs = (generated: string[]): string[] => {
  const previous = readManifest();
  const current = new Set(generated);
  const removed: string[] = [];
  for (const relPath of previous) {
    if (current.has(relPath)) {
      continue;
    }
    const stale = path.resolve(outputRoot, relPath);
    if (!stale.startsWith(outputRoot) || !fs.existsSync(stale)) {
      continue;
    }
    fs.rmSync(stale, { force: true });
    removed.push(relPath);
  }
  return removed;
};

type StyleOutput = {
  relPath: string;
  logicalRel: string;
  outputRel: string;
  outputPath: string;
  css: string;
};

const compileEntry = (
  relPath: string,
  style: "expanded" | "compressed"
): StyleOutput => {
  const sourcePath = path.resolve(sourceRoot, relPath);
  const logicalRel = relPath.replace(/\.scss$/i, ".css");
  const result = sass.compile(sourcePath, {
    style,
    loadPaths: [sourceRoot],
    silenceDeprecations: ["import"],
  });
  const outputRel = hashed_rel_path(logicalRel, hash_contents(result.css));
  const outputPath = path.resolve(outputRoot, outputRel);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, result.css, "utf-8");
  return { relPath, logicalRel, outputRel, outputPath, css: result.css };
};

export const compileStyles = ({
  minify = false,
  log = true,
}: { minify?: boolean; log?: boolean } = {}): {
  outputs: StyleOutput[];
  removed: string[];
} => {
  const style = minify ? "compressed" : "expanded";
  const entries = collectStyleEntries();
  if (!entries.length) {
    throw new Error(`No SCSS entries found in ${sourceRoot}`);
  }
  const outputs = entries.map((relPath) => compileEntry(relPath, style));
  const generated = outputs.map((item) => item.outputRel);
  const asset_entries: Record<string, string> = {};
  for (const item of outputs) {
    asset_entries[`css/${item.logicalRel}`] = `css/${item.outputRel}`;
  }
  const compiled = new Map<string, string>();
  for (const item of outputs) {
    compiled.set(`css/${item.logicalRel}`, item.css);
  }
  const config = read_bundle_config();
  for (const key of page_keys(config)) {
    const sources = dedupe(styles_for_page(config, key)).filter((src) => compiled.has(src));
    if (!sources.length) {
      continue;
    }
    const css = merge_css(sources.map((src) => compiled.get(src) ?? ""));
    const logical_rel = `bundles/${key}.css`;
    const output_rel = hashed_rel_path(logical_rel, hash_contents(css));
    const output_path = path.resolve(outputRoot, output_rel);
    fs.mkdirSync(path.dirname(output_path), { recursive: true });
    fs.writeFileSync(output_path, css, "utf-8");
    generated.push(output_rel);
    asset_entries[`css/${logical_rel}`] = `css/${output_rel}`;
  }
  const removed = removeStaleOutputs(generated);
  fs.writeFileSync(manifestPath, JSON.stringify(generated, null, 2) + "\n", "utf-8");
  write_asset_entries("css/", asset_entries);
  if (log) {
    console.log(
      `Compiled ${outputs.length} SCSS entries to ${outputRoot}` +
        (minify ? " (minified)" : "") +
        (removed.length ? ` (removed=${removed.length})` : "")
    );
  }
  return { outputs, removed };
};

const snapshotMtimes = (): Map<string, number> => {
  const mtimes = new Map<string, number>();
  walkScss(sourceRoot, (filePath) => {
    try {
      mtimes.set(filePath, fs.statSync(filePath).mtimeMs);
    } catch {
      mtimes.set(filePath, 0);
    }
  });
  return mtimes;
};

const watchStyles = (minify: boolean) => {
  let previous = snapshotMtimes();
  let building = false;
  let queued = false;

  const run = () => {
    if (building) {
      queued = true;
      return;
    }
    building = true;
    try {
      compileStyles({ minify });
    } catch (error) {
      console.error(`SCSS build failed: ${error_message(error)}`);
    } finally {
      building = false;
      if (queued) {
        queued = false;
        run();
      }
    }
  };

  run();
  console.log(`Watching ${sourceRoot} for changes...`);
  setInterval(() => {
    const next = snapshotMtimes();
    let changed = next.size !== previous.size;
    if (!changed) {
      for (const [filePath, mtime] of next) {
        if (previous.get(filePath) !== mtime) {
          changed = true;
          break;
        }
      }
    }
    if (changed) {
      previous = next;
      run();
    }
  }, 400);
};

const isMainModule = () => {
  if (!process.argv[1]) {
    return false;
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
};

if (isMainModule()) {
  const minify = process.argv.includes("--minify");
  try {
    if (process.argv.includes("--watch")) {
      watchStyles(minify);
    } else {
      compileStyles({ minify });
    }
  } catch (error) {
    console.error(`SCSS build failed: ${error_message(error)}`);
    process.exit(1);
  }
}
