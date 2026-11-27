import { HTTPStatus } from "@/core/configurations";
import { json_response, message_response } from "@/core/responses";
import { MusicLikeRequest } from "@/Requests/api/MusicLikeRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { music_like_service } from "@/Controllers/api/services";

export async function music_like_counts_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.music_like_counts",
    method: "GET",
  });
  const result = new MusicLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = music_like_service();

  const like_counts = await service.get_likes_count(data.music_id);
  const dislike_counts = await service.get_dislikes_count(data.music_id);
  const existing_vote: any = await service.get_user_vote(data.music_id, data.client_ip);

  return json_response({
    like_counts,
    dislike_counts,
    user_vote: existing_vote ? existing_vote.is_like : null,
  });
}

export async function music_like_counts_batch_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, {
    endpoint: "api.music_like_counts_batch",
    method: "GET",
  });
  const result = new MusicLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  if (!data.music_ids || !data.music_ids.length) {
    return json_response({ items: {} });
  }

  const service = music_like_service();
  const like_counts = await service.get_likes_counts_by_ids(data.music_ids);
  const dislike_counts = await service.get_dislikes_counts_by_ids(data.music_ids);

  const items: Record<string, unknown> = {};
  for (const music_id of data.music_ids) {
    const vote: any = await service.get_user_vote(music_id, data.client_ip);
    items[music_id] = {
      like_counts: like_counts[music_id] ?? 0,
      dislike_counts: dislike_counts[music_id] ?? 0,
      user_vote: vote ? vote.is_like : null,
    };
  }

  return json_response({ items });
}

export async function music_toggle_vote_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.music_toggle_vote" });
  const result = new MusicLikeRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const outcome = await music_like_service().toggle_vote(
    data.music_id,
    data.client_ip,
    Boolean(data.is_like),
  );
  return message_response("Vote updated", HTTPStatus.OK, { data: outcome });
}
