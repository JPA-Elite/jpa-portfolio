import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const manifest_path = path.join(
  process.cwd(),
  "src",
  "data",
  "asset-manifest.json"
);

export type AssetManifest = Record<string, string>;

export const read_asset_manifest = (): AssetManifest => {
  if (!fs.existsSync(manifest_path)) {
    return {};
  }
  try {
    const data: unknown = JSON.parse(fs.readFileSync(manifest_path, "utf-8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {};
    }
    return data as AssetManifest;
  } catch {
    return {};
  }
};

export const hash_contents = (contents: string | Uint8Array): string => {
  return crypto.createHash("sha256").update(contents).digest("hex").slice(0, 8);
};

export const hashed_rel_path = (rel_path: string, hash: string): string => {
  const dir = path.posix.dirname(rel_path);
  const ext = path.posix.extname(rel_path);
  const name = path.posix.basename(rel_path, ext);
  const file = `${name}.${hash}${ext}`;
  return dir === "." ? file : `${dir}/${file}`;
};

export const write_asset_entries = (
  prefix: string,
  entries: Record<string, string>
): AssetManifest => {
  const current = read_asset_manifest();
  const next: AssetManifest = {};
  for (const [key, value] of Object.entries(current)) {
    if (!key.startsWith(prefix)) {
      next[key] = value;
    }
  }
  Object.assign(next, entries);
  fs.mkdirSync(path.dirname(manifest_path), { recursive: true });
  fs.writeFileSync(manifest_path, JSON.stringify(next, null, 2) + "\n", "utf-8");
  return next;
};

export const ensure_asset_manifest = (): void => {
  if (fs.existsSync(manifest_path)) {
    return;
  }
  fs.mkdirSync(path.dirname(manifest_path), { recursive: true });
  fs.writeFileSync(manifest_path, "{}\n", "utf-8");
};

const is_main_module = (): boolean => {
  if (!process.argv[1]) {
    return false;
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
};

if (is_main_module()) {
  ensure_asset_manifest();
}
