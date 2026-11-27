import { HTTPStatus } from "@/core/configurations";
import { ok_error_response, ok_response } from "@/core/responses";
import { BookingRequest } from "@/Requests/api/BookingRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { booking_service } from "@/Controllers/api/services";
import { get_request_ip } from "@/security/ddos_guard";
import { verify_hcaptcha } from "@/security/hcaptcha";
import {
  BOOKING_EMAIL_SENT_MSG,
  BOOKING_RATE_LIMIT_ERROR,
  CAPTCHA_VERIFICATION_ERROR,
} from "@/constants/messages";

export async function booking_send_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.booking_send" });
  const result = new BookingRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const payload = ctx.json ?? {};
  const hcaptcha_token = String(payload.hcaptcha_token ?? "").trim();
  const ip = get_request_ip(ctx.headers, ctx.remote_addr);
  const [ok] = await verify_hcaptcha(hcaptcha_token, ip);
  if (!ok) {
    return ok_error_response(CAPTCHA_VERIFICATION_ERROR);
  }

  try {
    const svc = booking_service();

    const [allowed, retry_after] = svc.check_rate_limit(ip);
    if (!allowed) {
      const minutes = Math.max(1, Math.floor(retry_after / 60));
      return ok_error_response(
        BOOKING_RATE_LIMIT_ERROR.replace("{retry_after}", String(minutes)),
        HTTPStatus.TOO_MANY_REQUESTS,
        { retry_after_seconds: retry_after },
      );
    }

    svc.increment_count(ip);
    await svc.save_booking(data, ip);
    await svc.send_booking_email(data);

    return ok_response(BOOKING_EMAIL_SENT_MSG);
  } catch (error) {
    return ok_error_response(String(error));
  }
}
