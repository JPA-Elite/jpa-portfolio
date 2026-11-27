import { json_response, message_response } from "@/core/responses";
import { BuiltAppLikeRequest } from "@/Requests/api/BuiltAppLikeRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { built_app_like_service } from "@/Controllers/api/services";

export async function built_app_like_counts_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.built_app_like_counts",
    method: "GET",
  });
  const result = new BuiltAppLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = built_app_like_service();

  const like_counts = await service.get_likes_count(data.app_id);
  const dislike_counts = await service.get_dislikes_count(data.app_id);
  const existing_vote: any = await service.get_user_vote(data.app_id, data.client_ip);

  return json_response({
    like_counts,
    dislike_counts,
    user_vote: existing_vote ? existing_vote.is_like : null,
  });
}

export async function built_app_toggle_vote_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.built_app_toggle_vote" });
  const result = new BuiltAppLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const outcome = await built_app_like_service().toggle_vote(
    data.app_id,
    data.client_ip,
    Boolean(data.is_like),
  );
  return message_response("Vote updated", 200, { data: outcome });
}
