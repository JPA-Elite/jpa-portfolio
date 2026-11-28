import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import {
  hashed_rel_path,
  hash_contents,
  write_asset_entries,
} from "./asset-manifest";
import {
  module_entry_source,
  page_keys,
  read_bundle_config,
  scripts_for_page,
} from "./page-bundles";

const clientRoot = path.resolve(process.cwd(), "src", "client");
const outputRoot = path.resolve(process.cwd(), "public", "static", "js");
const manifestPath = path.resolve(outputRoot, ".client-manifest.json");

const toPosix = (value: string): string => value.split(path.sep).join("/");

const walkClient = (dir: string, callback: (filePath: string) => void): void => {
  if (!fs.existsSync(dir)) {
    return;
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkClient(fullPath, callback);
      continue;
    }
    callback(fullPath);
  }
};

const isEntry = (filePath: string): boolean => {
  return filePath.toLowerCase().endsWith(".ts") && !filePath.toLowerCase().endsWith(".d.ts");
};

export const collectClientEntries = (): string[] => {
  const entries: string[] = [];
  walkClient(clientRoot, (filePath) => {
    if (!isEntry(filePath)) {
      return;
    }
    entries.push(toPosix(path.relative(clientRoot, filePath)));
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

const import_pattern = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])(\.{1,2}\/[^"']+)\2/g;

const rewrite_imports = (
  source: string,
  rel_path: string,
  hashed: Map<string, string>
): string => {
  const dir = path.posix.dirname(rel_path);
  return source.replace(
    import_pattern,
    (match: string, prefix: string, quote: string, specifier: string) => {
      const logical = path.posix.normalize(path.posix.join(dir, specifier));
      const target = hashed.get(logical);
      if (!target) {
        return match;
      }
      let rewritten = path.posix.relative(dir, target);
      if (!rewritten.startsWith(".")) {
        rewritten = `./${rewritten}`;
      }
      return `${prefix}${quote}${rewritten}${quote}`;
    }
  );
};

const bundle_modules = async (sources: string[], minify: boolean): Promise<string> => {
  if (!sources.length) {
    return "";
  }
  const result = await esbuild.build({
    stdin: {
      contents: module_entry_source(sources),
      resolveDir: clientRoot,
      sourcefile: "bundle-entry.ts",
      loader: "ts",
    },
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    charset: "utf8",
    ...minify_options(minify),
    write: false,
    logLevel: "silent",
  });
  const output = result.outputFiles[0];
  return output ? Buffer.from(output.contents).toString("utf-8") : "";
};

export const combine_script_parts = (classic_parts: string[], module_code: string): string => {
  return [...classic_parts, module_code]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n;\n");
};

export const minify_options = (minify: boolean): esbuild.BuildOptions => {
  return {
    minifyWhitespace: minify,
    minifySyntax: minify,
    minifyIdentifiers: false,
  };
};

export const compileClient = async ({
  minify = false,
  log = true,
}: { minify?: boolean; log?: boolean } = {}): Promise<{
  outputs: string[];
  removed: string[];
}> => {
  const entries = collectClientEntries();
  if (!entries.length) {
    throw new Error(`No TypeScript entries found in ${clientRoot}`);
  }
  const result = await esbuild.build({
    entryPoints: entries.map((relPath) => path.resolve(clientRoot, relPath)),
    outbase: clientRoot,
    outdir: outputRoot,
    bundle: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
    charset: "utf8",
    ...minify_options(minify),
    write: false,
    logLevel: "silent",
  });
  const built = result.outputFiles.map((file) => {
    const rel = toPosix(path.relative(outputRoot, file.path));
    return { rel, contents: Buffer.from(file.contents) };
  });
  const hashed = new Map<string, string>();
  for (const file of built) {
    hashed.set(file.rel, hashed_rel_path(file.rel, hash_contents(file.contents)));
  }
  const outputs: string[] = [];
  const asset_entries: Record<string, string> = {};
  for (const file of built) {
    const target = hashed.get(file.rel) ?? file.rel;
    const rewritten = rewrite_imports(file.contents.toString("utf-8"), file.rel, hashed);
    const output_path = path.resolve(outputRoot, target);
    fs.mkdirSync(path.dirname(output_path), { recursive: true });
    fs.writeFileSync(output_path, rewritten, "utf-8");
    outputs.push(target);
    asset_entries[`js/${file.rel}`] = `js/${target}`;
  }
  const emitted = new Map<string, string>();
  for (const file of built) {
    emitted.set(`js/${file.rel}`, file.contents.toString("utf-8"));
  }
  const bundle_config = read_bundle_config();
  const bundle_jobs: Promise<void>[] = [];
  for (const key of page_keys(bundle_config)) {
    const sources = scripts_for_page(bundle_config, key);
    const classic_parts: string[] = [];
    const module_sources: string[] = [];
    for (const source of sources) {
      const text = emitted.get(source.src);
      if (text === undefined) {
        continue;
      }
      if (source.module) {
        module_sources.push(source.src.replace(/^js\//, ""));
      } else {
        classic_parts.push(text);
      }
    }
    if (!classic_parts.length && !module_sources.length) {
      continue;
    }
    bundle_jobs.push(
      (async () => {
        const module_code = await bundle_modules(module_sources, minify);
        const combined = combine_script_parts(classic_parts, module_code);
        const logical_rel = `bundles/${key}.js`;
        const output_rel = hashed_rel_path(logical_rel, hash_contents(combined));
        const output_path = path.resolve(outputRoot, output_rel);
        fs.mkdirSync(path.dirname(output_path), { recursive: true });
        fs.writeFileSync(output_path, combined, "utf-8");
        outputs.push(output_rel);
        asset_entries[`js/${logical_rel}`] = `js/${output_rel}`;
      })()
    );
  }
  await Promise.all(bundle_jobs);
  const removed = removeStaleOutputs(outputs);
  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(outputs, null, 2) + "\n", "utf-8");
  write_asset_entries("js/", asset_entries);
  if (log) {
    console.log(
      `Compiled ${outputs.length} client entries to ${outputRoot}` +
        (minify ? " (minified)" : "") +
        (removed.length ? ` (removed=${removed.length})` : "")
    );
  }
  return { outputs, removed };
};

const snapshotMtimes = (): Map<string, number> => {
  const mtimes = new Map<string, number>();
  walkClient(clientRoot, (filePath) => {
    try {
      mtimes.set(filePath, fs.statSync(filePath).mtimeMs);
    } catch {
      mtimes.set(filePath, 0);
    }
  });
  return mtimes;
};

const watchClient = (minify: boolean): void => {
  let previous = snapshotMtimes();
  let building = false;
  let queued = false;

  const run = (): void => {
    if (building) {
      queued = true;
      return;
    }
    building = true;
    compileClient({ minify })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Client build failed: ${message}`);
      })
      .finally(() => {
        building = false;
        if (queued) {
          queued = false;
          run();
        }
      });
  };

  run();
  console.log(`Watching ${clientRoot} for changes...`);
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

const isMainModule = (): boolean => {
  if (!process.argv[1]) {
    return false;
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
};

if (isMainModule()) {
  const minify = process.argv.includes("--minify");
  if (process.argv.includes("--watch")) {
    watchClient(minify);
  } else {
    compileClient({ minify }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Client build failed: ${message}`);
      process.exit(1);
    });
  }
}
