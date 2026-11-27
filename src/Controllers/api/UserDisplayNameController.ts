import { HTTPStatus } from "@/core/configurations";
import { errors_response, json_response, status_response } from "@/core/responses";
import { UserDisplayNameRequest } from "@/Requests/api/UserDisplayNameRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { user_display_name_service } from "@/Controllers/api/services";
import { NAME_CHANGE_LIMIT_ERROR } from "@/constants/messages";

export async function comment_username_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.comment_username" });
  const result = new UserDisplayNameRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = user_display_name_service();

  if (ctx.method === "GET") {
    const [display_name, remaining_changes] = await service.get_display_name(data.ip_address);
    return json_response({ display_name, remaining_changes });
  }

  const [display_name, remaining_changes] = await service.save_display_name(
    data.ip_address,
    data.display_name,
  );
  if (display_name === null) {
    return errors_response({ _global: NAME_CHANGE_LIMIT_ERROR }, HTTPStatus.TOO_MANY_REQUESTS, {
      remaining_changes,
    });
  }

  return status_response("success", null, HTTPStatus.OK, { display_name, remaining_changes });
}
