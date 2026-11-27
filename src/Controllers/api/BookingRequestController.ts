import { HTTPStatus } from "@/core/configurations";
import { json_response, message_response, ok_error_response, result_response } from "@/core/responses";
import { BookingRequestRequest } from "@/Requests/api/BookingRequestRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { booking_request_service } from "@/Controllers/api/services";
import {
  BOOKING_REQUEST_DELETE_MSG,
  BOOKING_REQUEST_NOT_FOUND_ERROR,
} from "@/constants/messages";

export async function booking_request_list_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.booking_request_list" });
  const result = new BookingRequestRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const [items, total] = await booking_request_service().get_paginated_list(
    data.page,
    data.per_page,
    data.order,
    data.search_query,
  );

  return json_response({
    booking_requests: items.map((item: any) => item.to_dict()),
    total,
    total_pages: Math.floor((total + data.per_page - 1) / data.per_page),
    search: data.search_query,
  });
}

export async function delete_booking_request_route(
  request: Request,
  booking_id: string,
): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.booking_request_delete" });
  const result = new BookingRequestRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const success = await booking_request_service().delete_booking(booking_id);
  if (success) {
    return message_response(BOOKING_REQUEST_DELETE_MSG);
  }
  return message_response(BOOKING_REQUEST_NOT_FOUND_ERROR, HTTPStatus.NOT_FOUND);
}

export async function clear_all_booking_requests_route(request: Request): Promise<Response> {
  try {
    const ctx = await buildRequestContext(request, { endpoint: "api.booking_request_clear" });
    const result = new BookingRequestRequest(ctx).validated();
    const invalid = validation_error(result);
    if (invalid) {
      return invalid;
    }

    const payload = await booking_request_service().delete_all_booking_requests();
    return result_response(payload);
  } catch (error) {
    return ok_error_response(String(error), HTTPStatus.OK);
  }
}
