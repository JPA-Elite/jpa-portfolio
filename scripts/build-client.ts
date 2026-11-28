import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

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

export const compileClient = async ({ log = true }: { log?: boolean } = {}): Promise<{
  outputs: string[];
  removed: string[];
}> => {
  const entries = collectClientEntries();
  if (!entries.length) {
    throw new Error(`No TypeScript entries found in ${clientRoot}`);
  }
  await esbuild.build({
    entryPoints: entries.map((relPath) => path.resolve(clientRoot, relPath)),
    outbase: clientRoot,
    outdir: outputRoot,
    bundle: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
    charset: "utf8",
    logLevel: "silent",
  });
  const outputs = entries.map((relPath) => relPath.replace(/\.ts$/i, ".js"));
  const removed = removeStaleOutputs(outputs);
  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(outputs, null, 2) + "\n", "utf-8");
  if (log) {
    console.log(
      `Compiled ${outputs.length} client entries to ${outputRoot}` +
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

const watchClient = (): void => {
  let previous = snapshotMtimes();
  let building = false;
  let queued = false;

  const run = (): void => {
    if (building) {
      queued = true;
      return;
    }
    building = true;
    compileClient()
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
  if (process.argv.includes("--watch")) {
    watchClient();
  } else {
    compileClient().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Client build failed: ${message}`);
      process.exit(1);
    });
  }
}
