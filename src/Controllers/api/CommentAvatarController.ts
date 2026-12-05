import { unlink } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { HTTPStatus } from "@/core/configurations";
import { errors_response, json_response, status_response } from "@/core/responses";
import { CommentAvatarRequest } from "@/Requests/api/CommentAvatarRequest";
import { CommentAvatarUploadRequest } from "@/Requests/api/CommentAvatarUploadRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { user_display_name_service } from "@/Controllers/api/services";
import { CloudinaryFolders, CloudinaryResourceType } from "@/constants/cloudinary";
import {
  AVATAR_CHANGE_LIMIT_ERROR,
  COMMENT_AVATAR_SIZE_ERROR,
  COMMENT_AVATAR_UPLOAD_ERROR,
  COMMENT_AVATAR_UPLOAD_SUCCESS,
} from "@/constants/messages";
import { compress_avatar_image, media_temp_path } from "@/utils/media";
import { cleanup_uploaded_files, upload_file_to_cloudinary } from "@/utils/cloudinaryUpload";
import { media_src_or_null } from "@/utils/media-url";

export const MAX_COMPRESSED_AVATAR_BYTES = 2 * 1024 * 1024;

export async function comment_avatar_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.comment_avatar" });
  const result = new CommentAvatarRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = user_display_name_service();

  if (ctx.method === "GET") {
    const [avatar_url, remaining] = await service.get_avatar_status(data.ip_address);
    return json_response({
      avatar_url: media_src_or_null(avatar_url),
      remaining_avatar_changes: remaining,
    });
  }

  if (ctx.method === "DELETE") {
    const [current_url, remaining] = await service.get_avatar_status(data.ip_address);
    if (!current_url) {
      return status_response("success", null, HTTPStatus.OK, { avatar_url: null });
    }
    if (Number(remaining) <= 0) {
      return errors_response({ avatar: AVATAR_CHANGE_LIMIT_ERROR }, HTTPStatus.TOO_MANY_REQUESTS, {
        code: "avatar_limit_reached",
        remaining_avatar_changes: 0,
      });
    }
    const [, previous_url] = await service.save_avatar(data.ip_address, null);
    if (previous_url && String(previous_url).startsWith("http")) {
      await cleanup_uploaded_files(null, previous_url);
    }
    return status_response("success", null, HTTPStatus.OK, { avatar_url: null });
  }

  const avatar_url = data.avatar_url;
  const [saved_url, previous_url] = await service.save_avatar(data.ip_address, avatar_url);
  if (saved_url === null || saved_url === undefined) {
    return errors_response({ avatar_url: AVATAR_CHANGE_LIMIT_ERROR }, HTTPStatus.TOO_MANY_REQUESTS, {
      code: "avatar_limit_reached",
      remaining_avatar_changes: 0,
    });
  }
  if (previous_url && String(previous_url).startsWith("http")) {
    await cleanup_uploaded_files(null, previous_url);
  }
  return status_response("success", null, HTTPStatus.OK, {
    avatar_url: media_src_or_null(avatar_url),
  });
}

export async function comment_avatar_upload_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.comment_avatar_upload" });
  const result = new CommentAvatarUploadRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  let new_avatar_url: string | null = null;
  const path = media_temp_path(data.avatar_file.name);
  let webp_path = path;

  try {
    const buffer = Buffer.from(await data.avatar_file.arrayBuffer());
    await writeFile(path, buffer);

    webp_path = await compress_avatar_image(path);

    const { statSync } = await import("node:fs");
    if (statSync(webp_path).size > MAX_COMPRESSED_AVATAR_BYTES) {
      await unlink(path).catch(() => void 0);
      if (webp_path !== path) {
        await unlink(webp_path).catch(() => void 0);
      }
      return errors_response({ avatar: COMMENT_AVATAR_SIZE_ERROR }, HTTPStatus.OK, {
        code: "avatar_too_large",
      });
    }

    const { readFile } = await import("node:fs/promises");
    const webp_buffer = await readFile(webp_path);
    new_avatar_url = await upload_file_to_cloudinary(webp_buffer, {
      resource_type: CloudinaryResourceType.IMAGE,
      folder: CloudinaryFolders.AVATAR,
      filename: "avatar.webp",
    });

    await unlink(path).catch(() => void 0);
    if (webp_path !== path) {
      await unlink(webp_path).catch(() => void 0);
    }

    if (!new_avatar_url || String(new_avatar_url).startsWith("Error")) {
      await cleanup_uploaded_files(null, new_avatar_url);
      return errors_response({ _global: COMMENT_AVATAR_UPLOAD_ERROR }, HTTPStatus.INTERNAL_SERVER_ERROR);
    }

    const [saved_url, previous_url] = await user_display_name_service().save_avatar(
      data.ip_address,
      new_avatar_url,
    );
    if (saved_url === null || saved_url === undefined) {
      await cleanup_uploaded_files(null, new_avatar_url);
      return errors_response({ avatar: AVATAR_CHANGE_LIMIT_ERROR }, HTTPStatus.TOO_MANY_REQUESTS, {
        code: "avatar_limit_reached",
        remaining_avatar_changes: 0,
      });
    }
    if (previous_url && String(previous_url).startsWith("http")) {
      await cleanup_uploaded_files(null, previous_url);
    }

    return status_response("success", COMMENT_AVATAR_UPLOAD_SUCCESS, HTTPStatus.OK, {
      avatar_url: media_src_or_null(new_avatar_url),
    });
  } catch (error) {
    await cleanup_uploaded_files(null, new_avatar_url);
    return errors_response(
      { _global: `${COMMENT_AVATAR_UPLOAD_ERROR}: ${error}` },
      HTTPStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
