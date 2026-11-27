import { NextResponse } from "next/server";
import { HTTPStatus } from "@/core/configurations";

export function json_response(payload: unknown, status_code: number = HTTPStatus.OK): NextResponse {
  return NextResponse.json(payload as any, { status: status_code });
}

export function message_response(
  message: string,
  status_code: number = HTTPStatus.OK,
  extra: Record<string, unknown> = {},
): NextResponse {
  return json_response({ message, ...extra }, status_code);
}

export function created_response(
  message: string,
  extra: Record<string, unknown> = {},
): NextResponse {
  return json_response({ message, ...extra }, HTTPStatus.CREATED);
}

export function ok_response(
  message: string | null = null,
  status_code: number = HTTPStatus.OK,
  extra: Record<string, unknown> = {},
): NextResponse {
  const payload: Record<string, unknown> = { ok: true };
  if (message !== null) {
    payload.message = message;
  }
  Object.assign(payload, extra);
  return json_response(payload, status_code);
}

export function ok_error_response(
  message: string,
  status_code: number = HTTPStatus.BAD_REQUEST,
  extra: Record<string, unknown> = {},
): NextResponse {
  return json_response({ ok: false, message, ...extra }, status_code);
}

export function result_response(
  result: Record<string, any>,
  status_code: number = HTTPStatus.OK,
): NextResponse {
  return json_response(
    {
      ok: result.status === "success",
      message: result.message ?? "",
    },
    status_code,
  );
}

export function status_response(
  state: string,
  message: string | null = null,
  status_code: number = HTTPStatus.OK,
  extra: Record<string, unknown> = {},
): NextResponse {
  const payload: Record<string, unknown> = { status: state };
  if (message !== null) {
    payload.message = message;
  }
  Object.assign(payload, extra);
  return json_response(payload, status_code);
}

export function errors_response(
  errors: unknown,
  status_code: number = HTTPStatus.BAD_REQUEST,
  extra: Record<string, unknown> = {},
): NextResponse {
  return json_response({ errors, ...extra }, status_code);
}

export function error_message_response(
  message: string,
  status_code: number = HTTPStatus.BAD_REQUEST,
  extra: Record<string, unknown> = {},
): NextResponse {
  return json_response({ error: message, ...extra }, status_code);
}
