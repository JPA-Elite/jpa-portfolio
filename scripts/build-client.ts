import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import {
  hashed_rel_path,
  hash_contents,
  write_asset_entries,
} from "./asset-manifest";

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
