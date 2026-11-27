import { HTTPStatus } from "@/core/configurations";
import { created_response, json_response, message_response } from "@/core/responses";
import { CompanyRoadmapRequest } from "@/Requests/api/CompanyRoadmapRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { company_roadmap_service } from "@/Controllers/api/services";
import { clear_cache_by_prefix } from "@/utils/cache";

function _clear_company_roadmap_caches(): void {
  clear_cache_by_prefix("profile_ui_");
}

export async function company_roadmap_list_route(request: Request): Promise<Response> {
  try {
    await company_roadmap_service().seed_default_company_roadmaps_if_empty();
  } catch {
    void 0;
  }

  const ctx = await buildRequestContext(request, { endpoint: "api.company_roadmap_list" });
  const result = new CompanyRoadmapRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [roadmaps, total] = await company_roadmap_service().get_paginated_company_roadmaps(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
    data.employment_type_filter,
    data.is_active_filter,
  );

  return json_response({
    roadmaps: roadmaps.map((roadmap: any) => roadmap.to_dict()),
    total_roadmaps: total,
    total_pages: Math.floor((total + data.per_page - 1) / data.per_page),
    search: data.search_query,
    employment_type: data.employment_type_filter,
    is_active: data.is_active_filter,
  });
}

export async function add_company_roadmap_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.company_roadmap_add" });
  const result = new CompanyRoadmapRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const roadmap_id = await company_roadmap_service().add_company_roadmap(validated_data(result));
  _clear_company_roadmap_caches();
  return created_response("Company roadmap entry added successfully.", { roadmap_id });
}

export async function update_company_roadmap_route(
  request: Request,
  roadmap_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.company_roadmap_update" });
  const result = new CompanyRoadmapRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await company_roadmap_service().update_company_roadmap(
    roadmap_id,
    validated_data(result),
  );
  if (!success) {
    return message_response("Company roadmap entry not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_company_roadmap_caches();
  return message_response("Company roadmap entry updated successfully.");
}

export async function delete_company_roadmap_route(
  request: Request,
  roadmap_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.company_roadmap_delete" });
  const result = new CompanyRoadmapRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await company_roadmap_service().delete_company_roadmap(roadmap_id);
  if (!success) {
    return message_response("Company roadmap entry not found.", HTTPStatus.NOT_FOUND);
  }

  _clear_company_roadmap_caches();
  return message_response("Company roadmap entry deleted successfully.");
}
