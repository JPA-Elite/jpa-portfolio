import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { GalleryRequest } from "@/Requests/api/GalleryRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { gallery_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";
import {
  GALLERY_ADD_MSG,
  GALLERY_DELETE_MSG,
  GALLERY_NOT_FOUND_ERROR,
  GALLERY_UPDATE_ERROR,
  GALLERY_UPDATE_MSG,
} from "@/constants/messages";

export async function gallery_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.gallery_list" });
  const result = new GalleryRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = gallery_service();

  let gallery_list: any[];
  let total_gallery: number;
  if (data.search_query) {
    [gallery_list, total_gallery] = await service.search_gallery_paginated(
      data.search_query,
      null,
      "en",
      data.page,
      data.per_page,
      data.order,
    );
  } else {
    [gallery_list, total_gallery] = await service.get_paginated_gallery_list(
      data.page,
      data.per_page,
      data.order,
    );
  }

  return json_response({
    gallery: gallery_list.map((gallery: any) => gallery.to_dict()),
    total_gallery,
    total_pages: Math.floor((total_gallery + data.per_page - 1) / data.per_page),
    search: data.search_query,
  });
}

export async function add_gallery_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.gallery_add" });
  const result = new GalleryRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const gallery_id = await gallery_service().add_gallery(validated_data(result));
  clear_cache_by_prefix("gallery_");
  return created_response(GALLERY_ADD_MSG, { gallery_id });
}

export async function update_gallery_route(request: Request, gallery_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.gallery_update" });
  const result = new GalleryRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await gallery_service().update_gallery(gallery_id, validated_data(result));
  if (success) {
    clear_cache_by_prefix("gallery_");
    return message_response(GALLERY_UPDATE_MSG);
  }
  return message_response(GALLERY_UPDATE_ERROR, HTTPStatus.BAD_REQUEST);
}

export async function delete_gallery_route(request: Request, gallery_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.gallery_delete" });
  const result = new GalleryRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await gallery_service().delete_gallery(gallery_id);
  if (success) {
    clear_cache_by_prefix("gallery_");
    return message_response(GALLERY_DELETE_MSG);
  }
  return message_response(GALLERY_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
}
