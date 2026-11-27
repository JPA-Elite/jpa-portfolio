import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { BuiltAppRequest } from "@/Requests/api/BuiltAppRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { built_app_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";

function _clear_built_app_caches(): void {
  clear_cache_by_prefix("portfolio_");
  clear_cache_by_prefix("app_details_");
}

export async function built_app_list_route(request: Request): Promise<Response> {
  try {
    await built_app_service().seed_default_built_apps_if_empty();
  } catch {
    void 0;
  }

  const ctx = await buildRequestContext(request, { endpoint: "api.built_app_list" });
  const result = new BuiltAppRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [app_list, total] = await built_app_service().get_paginated_built_apps(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
    data.platform_filter,
    data.is_active_filter,
  );

  return json_response({
    apps: app_list.map((app: any) => app.to_dict()),
    total_apps: total,
    total_pages: Math.floor((total + data.per_page - 1) / data.per_page),
    search: data.search_query,
    platform: data.platform_filter,
    is_active: data.is_active_filter,
  });
}

export async function add_built_app_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.built_app_add" });
  const result = new BuiltAppRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const app_id = await built_app_service().add_built_app(validated_data(result));
  _clear_built_app_caches();
  return created_response("Built app added successfully.", { app_id });
}

export async function update_built_app_route(request: Request, app_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.built_app_update" });
  const result = new BuiltAppRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await built_app_service().update_built_app(app_id, validated_data(result));
  if (!success) {
    return message_response("Built app not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_built_app_caches();
  return message_response("Built app updated successfully.");
}

export async function delete_built_app_route(request: Request, app_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.built_app_delete" });
  const result = new BuiltAppRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await built_app_service().delete_built_app(app_id);
  if (!success) {
    return message_response("Built app not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_built_app_caches();
  return message_response("Built app deleted successfully.");
}
