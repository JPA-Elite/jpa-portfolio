import { execFile } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { CLOUDINARY_API_BASE } from "@/constants/cloudinary";

const execFileAsync = promisify(execFile);

export async function compress_avatar_image(
  input_path: string,
  max_dimension: number = 256,
  max_bytes: number = 2 * 1024 * 1024,
): Promise<string> {
  const webp_path = `${input_path.replace(/\.[^./\\]+$/, "")}.webp`;
  const scale = `scale='min(${max_dimension},iw)':'min(${max_dimension},ih)':force_original_aspect_ratio=decrease`;

  let quality = 85;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await execFileAsync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-i",
      input_path,
      "-vf",
      scale,
      "-c:v",
      "libwebp",
      "-quality",
      String(quality),
      webp_path,
    ]);

    if (existsSync(webp_path) && statSync(webp_path).size <= max_bytes) {
      return webp_path;
    }
    if (quality <= 25) {
      break;
    }
    quality -= 15;
  }

  return webp_path;
}

export function media_temp_path(original_name: string): string {
  const extension = path.extname(original_name || "") || ".bin";
  return path.join(
    process.env.TEMP ?? process.env.TMPDIR ?? "/tmp",
    `avatar_${Date.now()}_${Math.random().toString(36).slice(2)}${extension}`,
  );
}

function cloudinaryAuthHeader(): string | null {
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) {
    return null;
  }
  return `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`;
}

export function cloudinaryPublicIdFromUrl(imageUrl: string): string | null {
  if (!imageUrl || typeof imageUrl !== "string") {
    return null;
  }
  try {
    const url = new URL(imageUrl);
    const marker = "/upload/";
    const index = url.pathname.indexOf(marker);
    if (index === -1) {
      return null;
    }
    let rest = url.pathname.slice(index + marker.length);
    rest = rest.replace(/^v\d+\//, "");
    return decodeURIComponent(rest.replace(/\.[a-zA-Z0-9]+$/, ""));
  } catch {
    return null;
  }
}

export async function delete_image_from_cloudinary(imageUrl: string): Promise<boolean> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const authHeader = cloudinaryAuthHeader();
  const publicId = cloudinaryPublicIdFromUrl(imageUrl);

  if (!cloudName || !authHeader || !publicId) {
    return false;
  }

  try {
    const response = await fetch(
      `${CLOUDINARY_API_BASE}/${cloudName}/resources/image/upload?public_ids[]=${encodeURIComponent(publicId)}`,
      {
        method: "DELETE",
        headers: { Authorization: authHeader },
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}
