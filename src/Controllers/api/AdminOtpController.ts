import { HTTPStatus } from "@/core/configurations";
import { ok_error_response, ok_response } from "@/core/responses";
import { AdminOtpRequest } from "@/Requests/api/AdminOtpRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { OtpService } from "@/Services/OtpService";
import { SessionStore } from "@/security/session";
import { append_flash } from "@/security/flash";
import { FACE_VERIFIED_SESSION_KEY } from "@/security/middleware";
import { WELCOME_ADMIN_MSG } from "@/constants/messages";

export async function admin_otp_send_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_otp_send" });
  const result = new AdminOtpRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    let email = validated_data(result).email as string;

    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    const svc = new OtpService();

    if (!email) {
      try {
        email = await svc.get_user_email(String(user_id));
      } catch {
        email = "";
      }
    }

    if (!email) {
      return ok_error_response("OTP email not configured. Please set it in Admin Settings.");
    }

    const message = await svc.send_otp(String(user_id), email);
    return ok_response(message);
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_otp_verify_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_otp_verify" });
  const result = new AdminOtpRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const otp = validated_data(result).otp as string;

    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    const svc = new OtpService();
    const outcome = await svc.verify_otp(String(user_id), otp);

    if (!outcome.ok) {
      let status_code: number = HTTPStatus.FORBIDDEN;
      if (outcome.reason === "cooldown") {
        status_code = HTTPStatus.TOO_MANY_REQUESTS;
      }

      return ok_error_response(outcome.message || "Invalid/expired OTP.", status_code, {
        reason: outcome.reason,
        retry_after_seconds: outcome.retry_after_seconds,
        attempts_remaining: outcome.attempts_remaining,
      });
    }

    session.set(FACE_VERIFIED_SESSION_KEY, true);
    session.pop("_admin_otp_pending", null);
    await session.save();

    const response = ok_response("OTP verified");
    append_flash(response, request, WELCOME_ADMIN_MSG, "success");
    return response;
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_otp_reset_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_otp_reset" });
  const result = new AdminOtpRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const session = await SessionStore.load();
    session.pop(FACE_VERIFIED_SESSION_KEY, null);
    session.pop("_admin_otp_pending", null);
    await session.save();

    const response = ok_response("OTP verification gate cleared");
    append_flash(response, request, "Email OTP verification skipped.", "info");
    return response;
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_otp_email_get_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_otp_email_get" });
  const result = new AdminOtpRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    const svc = new OtpService();
    const email = await svc.get_user_email(String(user_id));
    const retry_after_seconds = await svc.get_cooldown_remaining_seconds(String(user_id));

    const message =
      retry_after_seconds && retry_after_seconds > 0
        ? `Too many invalid attempts. Please wait ${retry_after_seconds} seconds and try again.`
        : "";

    return ok_response(message, HTTPStatus.OK, { email, retry_after_seconds });
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_otp_email_save_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_otp_email_save" });
  const result = new AdminOtpRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const email = validated_data(result).email as string;

    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    const svc = new OtpService();
    await svc.update_user_email(String(user_id), email);
    return ok_response("OTP email updated");
  } catch (error) {
    return ok_error_response(String(error));
  }
}
