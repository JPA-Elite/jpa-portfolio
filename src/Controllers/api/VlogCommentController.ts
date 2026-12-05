import { HTTPStatus } from "@/core/configurations";
import { json_response, status_response } from "@/core/responses";
import { VlogCommentRequest } from "@/Requests/api/VlogCommentRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { vlog_comment_service_with_display_name } from "@/Controllers/api/services";
import { media_src_or_null } from "@/utils/media-url";
import {
  COMMENT_DELETE_ALL_SUCCESS,
  COMMENT_DELETE_FORBIDDEN,
  COMMENT_DELETE_SUCCESS,
  COMMENT_NOT_FOUND_ERROR,
} from "@/constants/messages";

export async function vlog_comments_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.vlog_comments" });
  const result = new VlogCommentRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = vlog_comment_service_with_display_name();

  if (ctx.method === "GET") {
    const [comments, total] = await service.get_comments(
      data.vlog_id,
      data.ip_address,
      data.page,
      data.limit,
    );
    const [display_name, avatar_url, remaining_changes] = await service.get_profile(
      data.ip_address,
    );
    return json_response({
      comments: Array.isArray(comments)
        ? comments.map((comment: Record<string, any>) => {
            const avatar = media_src_or_null(comment.avatar_url);
            return avatar ? { ...comment, avatar_url: avatar } : comment;
          })
        : comments,
      total,
      page: data.page,
      limit: data.limit,
      display_name,
      avatar_url: media_src_or_null(avatar_url),
      remaining_changes,
    });
  }

  const comment_id = await service.add_comment(data.vlog_id, data.ip_address, data.text);
  return status_response("success", null, HTTPStatus.OK, { comment_id });
}

export async function vlog_like_comment_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.vlog_comment_like" });
  const result = new VlogCommentRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const outcome = await vlog_comment_service_with_display_name().toggle_like(
    data.comment_id,
    data.ip_address,
  );
  if (outcome === null || outcome === undefined) {
    return status_response("error", COMMENT_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
  }

  return status_response("success", null, HTTPStatus.OK, { ...(outcome as object) });
}

export async function vlog_delete_comment_route(
  request: Request,
  comment_id: string | null = null,
): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.vlog_comment_delete",
    view_args: comment_id ? { comment_id } : {},
  });
  const result = new VlogCommentRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const outcome = await vlog_comment_service_with_display_name().delete_comment(
    data.comment_id || comment_id,
    data.ip_address,
  );
  if (outcome === null || outcome === undefined) {
    return status_response("error", COMMENT_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
  }
  if (outcome === false) {
    return status_response("error", COMMENT_DELETE_FORBIDDEN, HTTPStatus.FORBIDDEN);
  }

  return status_response("success", COMMENT_DELETE_SUCCESS);
}

export async function vlog_delete_all_comments_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.vlog_comments_delete_all" });
  const result = new VlogCommentRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const deleted = await vlog_comment_service_with_display_name().delete_all_comments(
    data.vlog_id,
    data.ip_address,
  );
  return status_response("success", COMMENT_DELETE_ALL_SUCCESS, HTTPStatus.OK, { deleted });
}
