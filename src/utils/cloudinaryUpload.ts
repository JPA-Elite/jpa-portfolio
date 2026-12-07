import crypto from "node:crypto";
import { CLOUDINARY_API_BASE } from "@/constants/cloudinary";
import { delete_image_from_cloudinary } from "@/utils/media";

function signature(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${sorted}${apiSecret}`).digest("hex");
}

export async function upload_file_to_cloudinary(
  buffer: Buffer,
  options: {
    resource_type?: string;
    folder?: string;
    public_id?: string;
    filename?: string;
  } = {},
): Promise<string | null> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  const resourceType = options.resource_type ?? "image";
  const timestamp = String(Math.floor(Date.now() / 1000));

  const signParams: Record<string, string> = { timestamp };
  if (options.folder) {
    signParams.folder = options.folder;
  }
  if (options.public_id) {
    signParams.public_id = options.public_id;
  }

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)]), options.filename ?? "upload");
  form.append("api_key", apiKey);
  form.append("timestamp", timestamp);
  form.append("signature", signature(signParams, apiSecret));
  if (options.folder) {
    form.append("folder", options.folder);
  }
  if (options.public_id) {
    form.append("public_id", options.public_id);
  }

  const response = await fetch(`${CLOUDINARY_API_BASE}/${cloudName}/${resourceType}/upload`, {
    method: "POST",
    body: form,
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as Record<string, any>;
  return payload.secure_url ?? payload.url ?? null;
}

export async function cleanup_uploaded_files(
  video_url?: string | null,
  image_url?: string | null,
): Promise<void> {
  if (video_url) {
    await delete_image_from_cloudinary(video_url);
  }
  if (image_url) {
    await delete_image_from_cloudinary(image_url);
  }
}
