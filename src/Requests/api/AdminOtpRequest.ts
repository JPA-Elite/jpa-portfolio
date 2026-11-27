import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class AdminOtpRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("send")) {
      return this._validate_send();
    }
    if (route.includes("verify")) {
      return this._validate_verify();
    }
    if (route.includes("reset")) {
      return this._validate_reset();
    }
    if (route.includes("email") && route.includes("get")) {
      return this._validate_email_get();
    }
    if (route.includes("email") && route.includes("save")) {
      return this._validate_email_save();
    }

    return this._unknown_route();
  }

  _validate_send(): ValidatedResult {
    const payload = this.ctx.json ?? {};
    const email = String(payload.email ?? "").trim();
    return this._success_response({ email });
  }

  _validate_verify(): ValidatedResult {
    const payload = this.ctx.json ?? {};
    const otp = String(payload.otp ?? "").trim();

    if (!this._require("otp", otp)) {
      return this._invalid(this._errors);
    }

    return this._success_response({ otp });
  }

  _validate_reset(): ValidatedResult {
    return this._success_response({});
  }

  _validate_email_get(): ValidatedResult {
    return this._success_response({});
  }

  _validate_email_save(): ValidatedResult {
    const payload = this.ctx.json ?? {};
    const email = String(payload.email ?? "").trim();

    if (!this._require("email", email, "Missing email.")) {
      return this._invalid(this._errors);
    }

    return this._success_response({ email });
  }
}
