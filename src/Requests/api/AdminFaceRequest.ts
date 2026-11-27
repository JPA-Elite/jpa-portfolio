import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class AdminFaceRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("register")) {
      return this._validate_register();
    }
    if (route.includes("records")) {
      return this._validate_records();
    }
    if (route.includes("verify")) {
      return this._validate_verify();
    }

    return this._unknown_route();
  }

  _collect_images(): ValidatedResult {
    const payload = this.ctx.json ?? {};
    const image_b64_list = payload.image_b64_list;

    let b64_list: string[];
    if (Array.isArray(image_b64_list) && image_b64_list.length > 0) {
      b64_list = image_b64_list.filter((x: unknown) => typeof x === "string") as string[];
    } else {
      const b64 = payload.image_b64;
      if (!b64 || typeof b64 !== "string") {
        this._errors.image_b64 = "Missing image_b64";
        return this._invalid(this._errors);
      }
      b64_list = [b64];
    }

    if (!b64_list.length) {
      this._errors.image_b64 = "Missing image captures";
      return this._invalid(this._errors);
    }

    return this._success_response({ image_b64_list: b64_list });
  }

  _validate_register(): ValidatedResult {
    return this._collect_images();
  }

  _validate_records(): ValidatedResult {
    return this._success_response({});
  }

  _validate_verify(): ValidatedResult {
    return this._collect_images();
  }
}
