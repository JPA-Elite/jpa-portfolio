import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { KeyProjectRequest } from "@/Requests/api/KeyProjectRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { key_project_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";

function _clear_key_project_caches(): void {
  clear_cache_by_prefix("profile_ui_");
}

export async function key_project_list_route(request: Request): Promise<Response> {
  try {
    await key_project_service().seed_default_projects_if_empty();
  } catch {
    void 0;
  }

  const ctx = await buildRequestContext(request, { endpoint: "api.key_project_list" });
  const result = new KeyProjectRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [project_list, total] = await key_project_service().get_paginated_key_projects(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
    data.status_filter,
    data.is_active_filter,
  );

  return json_response({
    projects: project_list.map((project: any) => project.to_dict()),
    total_projects: total,
    total_pages: Math.floor((total + data.per_page - 1) / data.per_page),
    search: data.search_query,
    status: data.status_filter,
    is_active: data.is_active_filter,
  });
}

export async function add_key_project_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.key_project_add" });
  const result = new KeyProjectRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const project_id = await key_project_service().add_key_project(validated_data(result));
  _clear_key_project_caches();
  return created_response("Key project added successfully.", { project_id });
}

export async function update_key_project_route(
  request: Request,
  project_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.key_project_update" });
  const result = new KeyProjectRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await key_project_service().update_key_project(project_id, validated_data(result));
  if (!success) {
    return message_response("Key project not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_key_project_caches();
  return message_response("Key project updated successfully.");
}

export async function delete_key_project_route(
  request: Request,
  project_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.key_project_delete" });
  const result = new KeyProjectRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await key_project_service().delete_key_project(project_id);
  if (!success) {
    return message_response("Key project not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_key_project_caches();
  return message_response("Key project deleted successfully.");
}
