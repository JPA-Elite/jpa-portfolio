import { HTTPStatus } from "@/core/configurations";
import { json_response, message_response } from "@/core/responses";
import { LoginAttemptRequest } from "@/Requests/api/LoginAttemptRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { login_attempt_service } from "@/Controllers/api/services";
import {
  LOGIN_ATTEMPT_DELETE_MSG,
  LOGIN_ATTEMPT_NOT_FOUND_ERROR,
} from "@/constants/messages";

export async function login_attempt_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.login_attempt_list" });
  const result = new LoginAttemptRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [login_attempt_list, total] = await login_attempt_service().get_paginated_login_attempt_list(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
  );

  return json_response({
    login_attempt: login_attempt_list.map((entry: any) => entry.to_dict()),
    total_login_attempt: total,
    total_pages: Math.floor((total + data.per_page - 1) / data.per_page),
    search: data.search_query,
  });
}

export async function delete_login_attempt_route(
  request: Request,
  login_attempt_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.login_attempt_delete" });
  const result = new LoginAttemptRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await login_attempt_service().delete_login_attempt(login_attempt_id);
  if (success) {
    return message_response(LOGIN_ATTEMPT_DELETE_MSG);
  }
  return message_response(LOGIN_ATTEMPT_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
}
