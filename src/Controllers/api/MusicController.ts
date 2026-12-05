import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { MusicRequest } from "@/Requests/api/MusicRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { music_service } from "@/Controllers/api/services";
import { Music } from "@/Models/Music";
import { media_src } from "@/utils/media-url";
import {
  MUSIC_ADD_MSG,
  MUSIC_DELETE_MSG,
  MUSIC_NOT_FOUND_ERROR,
  MUSIC_UPDATE_FAILED_ERROR,
  MUSIC_UPDATE_MSG,
} from "@/constants/messages";

export async function music_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.music_list" });
  const result = new MusicRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [music_list, total_music] = await music_service().get_paginated_music_list(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
    data.category,
  );

  return json_response({
    music: music_list.map((track: any) => {
      const dict = track.to_dict();
      const mapped: Record<string, unknown> = { ...dict };
      const image = media_src(dict.image);
      const url = media_src(dict.url, { download_name: String(dict.title ?? "") });
      if (image) {
        mapped.image = image;
      }
      if (url) {
        mapped.url = url;
      }
      return mapped;
    }),
    total_music,
    total_pages: Math.floor((total_music + data.per_page - 1) / data.per_page),
    page: data.page,
    per_page: data.per_page,
    search: data.search_query,
    category: data.category,
  });
}

export async function add_music_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.music_add" });
  const result = new MusicRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const music_id = await music_service().add_music(validated_data(result));
  return created_response(MUSIC_ADD_MSG, { music_id });
}

export async function update_music_route(request: Request, music_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.music_update" });
  const result = new MusicRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await music_service().update_music(music_id, validated_data(result));
  if (success) {
    return message_response(MUSIC_UPDATE_MSG);
  }
  return message_response(MUSIC_UPDATE_FAILED_ERROR, HTTPStatus.BAD_REQUEST);
}

export async function delete_music_route(request: Request, music_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.music_delete" });
  const result = new MusicRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await music_service().delete_music(music_id);
  if (success) {
    return message_response(MUSIC_DELETE_MSG);
  }
  return message_response(MUSIC_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
}

export async function music_categories_route(): Promise<Response> {
  const service = music_service();
  const all_categories = Music.CATEGORIES;
  const raw_counts = await service.get_category_counts();
  const categories = all_categories.filter((category) => Boolean(category));
  const counts: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw_counts)) {
    if (key) {
      counts[key] = value as number;
    }
  }
  counts.All = await service.get_total_music_count();
  return json_response({ categories, counts });
}
