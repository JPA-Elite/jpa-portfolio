import { HTTPStatus } from "@/core/configurations";
import { json_response, ok_error_response, result_response } from "@/core/responses";
import { DashboardRequest } from "@/Requests/api/DashboardRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { dashboard_service, visit_service } from "@/Controllers/api/services";

export async function visits_info_route(request: Request): Promise<Response> {
  const counts = await visit_service().count_visits();
  return json_response({
    data: null,
    visitor_total_count: counts.visitor_total_count,
    bot_total_count: counts.bot_total_count,
    total_count: counts.visitor_total_count + counts.bot_total_count,
  });
}

export async function visits_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.visits_list" });
  const result = new DashboardRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [documents, total_docs] = await visit_service().get_paginated_system_info(
    data.page,
    data.per_page,
    data.order,
    data.search,
  );

  return json_response({
    data: documents.map((doc: any) => doc.to_dict()),
    total: total_docs,
    page: data.page,
    perPage: data.per_page,
  });
}

export async function visits_delete_route(request: Request, record_id: string): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.visits_delete" });
  const result = new DashboardRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  let records = data.records ?? [];
  if (!records.length && record_id) {
    records = [{ _id: record_id }];
  }
  if (!records.length) {
    return ok_error_response("Invalid record IDs.", HTTPStatus.OK);
  }

  const payload = await visit_service().delete_page_system_info(records);
  return result_response(payload);
}

export async function recent_activity_delete_route(
  request: Request,
  record_ids: string[] | null = null,
): Promise<Response> {
  try {
    const ctx = await buildRequestContext(request, { endpoint: "api.recent_activity_delete" });
    const result = new DashboardRequest(ctx).validated();
    const invalid = validation_error(result);
    if (invalid) {
      return invalid;
    }

    const data = validated_data(result);
    const ids = data.record_ids && data.record_ids.length ? data.record_ids : record_ids ?? [];
    if (!ids.length) {
      return ok_error_response("Invalid record IDs.", HTTPStatus.OK);
    }

    const payload = await dashboard_service().delete_activity_logs(ids);
    return result_response(payload);
  } catch (error) {
    return ok_error_response(String(error), HTTPStatus.OK);
  }
}

export async function clear_all_visitors_route(request: Request): Promise<Response> {
  try {
    const ctx = await buildRequestContext(request, { endpoint: "api.clear_all_visitors" });
    const result = new DashboardRequest(ctx).validated();
    const invalid = validation_error(result);
    if (invalid) {
      return invalid;
    }

    const payload = await visit_service().delete_all_visitors();
    return result_response(payload);
  } catch (error) {
    return ok_error_response(String(error), HTTPStatus.OK);
  }
}

export async function clear_all_activity_route(request: Request): Promise<Response> {
  try {
    const ctx = await buildRequestContext(request, { endpoint: "api.clear_all_activity" });
    const result = new DashboardRequest(ctx).validated();
    const invalid = validation_error(result);
    if (invalid) {
      return invalid;
    }

    const payload = await dashboard_service().delete_activity_logs([]);
    return result_response(payload);
  } catch (error) {
    return ok_error_response(String(error), HTTPStatus.OK);
  }
}

export async function recent_activity_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.recent_activity" });
  const result = new DashboardRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [items, total] = await dashboard_service().get_paginated_recent_activity(
    data.page,
    data.per_page,
    data.order,
    data.search,
  );

  return json_response({
    data: items,
    total,
    page: data.page,
    perPage: data.per_page,
  });
}

export async function dashboard_summary_route(
  request: Request,
  recent_limit: number = 0,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.dashboard_summary" });
  const result = new DashboardRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const limit = data.recent_limit ?? recent_limit;
  const summary = await dashboard_service().get_summary(Number(limit) || 0);
  return json_response(summary);
}
