import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { VideoRequest } from "@/Requests/api/VideoRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { video_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";
import {
  VIDEO_ADD_MSG,
  VIDEO_DELETE_MSG,
  VIDEO_NOT_FOUND_ERROR,
  VIDEO_UPDATE_FAILED_ERROR,
  VIDEO_UPDATE_MSG,
} from "@/constants/messages";

export async function video_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.video_list" });
  const result = new VideoRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = video_service();

  let video_list: any[];
  let total_video: number;
  if (data.search_query) {
    [video_list, total_video] = await service.search_video_paginated(
      data.search_query,
      null,
      "en",
      data.page,
      data.per_page,
      data.order,
    );
  } else {
    [video_list, total_video] = await service.get_paginated_video_list(
      data.page,
      data.per_page,
      data.order,
    );
  }

  return json_response({
    video: video_list.map((video: any) => video.to_dict()),
    total_video,
    total_pages: Math.floor((total_video + data.per_page - 1) / data.per_page),
    search: data.search_query,
  });
}

export async function add_video_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.video_add" });
  const result = new VideoRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const video_id = await video_service().add_video(validated_data(result));
  clear_cache_by_prefix("vlog_");
  return created_response(VIDEO_ADD_MSG, { video_id });
}

export async function update_video_route(request: Request, video_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.video_update" });
  const result = new VideoRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await video_service().update_video(video_id, validated_data(result));
  if (success) {
    clear_cache_by_prefix("vlog_");
    return message_response(VIDEO_UPDATE_MSG);
  }
  return message_response(VIDEO_UPDATE_FAILED_ERROR, HTTPStatus.BAD_REQUEST);
}

export async function delete_video_route(request: Request, video_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.video_delete" });
  const result = new VideoRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await video_service().delete_video(video_id);
  if (success) {
    clear_cache_by_prefix("vlog_");
    return message_response(VIDEO_DELETE_MSG);
  }
  return message_response(VIDEO_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
}
