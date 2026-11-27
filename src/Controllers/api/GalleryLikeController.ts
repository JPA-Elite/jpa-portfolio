import { HTTPStatus } from "@/core/configurations";
import { error_message_response, json_response, message_response } from "@/core/responses";
import { GalleryLikeRequest } from "@/Requests/api/GalleryLikeRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { gallery_comment_service, gallery_like_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";
import { GALLERY_LIKE_TOGGLE_MSG } from "@/constants/messages";

async function _entry_for(gallery_id: string, client_ip: string): Promise<Record<string, unknown>> {
  const comment_counts = await gallery_comment_service().count_comments_by_gallery(gallery_id);
  const like_counts = await gallery_like_service().get_gallery_likes_count_by_id(gallery_id);
  const like_doc: any = await gallery_like_service().get_gallery_likes_by_id_and_ip(
    gallery_id,
    client_ip,
    { like: 1 },
  );
  const is_liked = like_doc ? like_doc.to_dict() : false;

  return {
    comment_counts,
    like_counts,
    is_liked: is_liked ? is_liked.like : false,
  };
}

export async function get_gallery_likes_count_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.gallery_like_count",
    method: "GET",
  });
  const result = new GalleryLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  return json_response(await _entry_for(data.gallery_id, data.client_ip));
}

export async function get_gallery_likes_counts_batch_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.gallery_like_count_batch",
    method: "GET",
  });
  const result = new GalleryLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  if (!data.gallery_ids || !data.gallery_ids.length) {
    return json_response({ items: {} });
  }

  const items: Record<string, unknown> = {};
  for (const gallery_id of data.gallery_ids) {
    items[gallery_id] = await _entry_for(gallery_id, data.client_ip);
  }

  return json_response({ items });
}

export async function add_gallery_like_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.gallery_like_add" });
  const result = new GalleryLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);

  try {
    const outcome = await gallery_like_service().toggle_gallery_like(
      data.gallery_id,
      data.client_ip,
    );
    clear_cache_by_prefix("gallery_");
    return message_response(GALLERY_LIKE_TOGGLE_MSG, HTTPStatus.OK, { data: outcome });
  } catch (error) {
    return error_message_response(String(error), HTTPStatus.INTERNAL_SERVER_ERROR);
  }
}
