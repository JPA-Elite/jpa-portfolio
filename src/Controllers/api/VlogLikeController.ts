import { HTTPStatus } from "@/core/configurations";
import { error_message_response, json_response, message_response } from "@/core/responses";
import { VlogLikeRequest } from "@/Requests/api/VlogLikeRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { vlog_comment_service, vlog_like_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";
import { VIDEO_LIKE_TOGGLE_MSG } from "@/constants/messages";

export async function get_vlog_likes_count_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.vlog_like_count",
    method: "GET",
  });
  const result = new VlogLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const comment_counts = await vlog_comment_service().count_comments_by_vlog(data.vlog_id);
  const like_counts = await vlog_like_service().get_vlog_likes_count_by_id(data.vlog_id);
  const like_doc: any = await vlog_like_service().get_vlog_likes_by_id_and_ip(
    data.vlog_id,
    data.client_ip,
    { like: 1 },
  );
  const is_liked = like_doc ? like_doc.to_dict() : false;

  return json_response({
    comment_counts,
    like_counts,
    is_liked: is_liked ? is_liked.like : false,
  });
}

export async function get_vlog_likes_counts_batch_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.vlog_like_count_batch",
    method: "GET",
  });
  const result = new VlogLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  if (!data.vlog_ids || !data.vlog_ids.length) {
    return json_response({ items: {} });
  }

  const comment_counts_by_vlog = await vlog_comment_service().count_comments_by_vlog_ids(
    data.vlog_ids,
  );
  const like_counts_by_vlog = await vlog_like_service().get_vlog_likes_counts_by_ids(data.vlog_ids);
  const liked_states_by_vlog = await vlog_like_service().get_vlog_liked_states_by_ids_and_ip(
    data.vlog_ids,
    data.client_ip,
  );

  const items: Record<string, unknown> = {};
  for (const vlog_id of data.vlog_ids) {
    items[vlog_id] = {
      comment_counts: comment_counts_by_vlog[vlog_id] ?? 0,
      like_counts: like_counts_by_vlog[vlog_id] ?? 0,
      is_liked: liked_states_by_vlog[vlog_id] ?? false,
    };
  }

  return json_response({ items });
}

export async function add_vlog_like_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.vlog_like_add" });
  const result = new VlogLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);

  try {
    const outcome = await vlog_like_service().toggle_vlog_like(data.vlog_id, data.client_ip);
    clear_cache_by_prefix("vlog_");
    return message_response(VIDEO_LIKE_TOGGLE_MSG, HTTPStatus.OK, { data: outcome });
  } catch (error) {
    return error_message_response(String(error), HTTPStatus.INTERNAL_SERVER_ERROR);
  }
}
