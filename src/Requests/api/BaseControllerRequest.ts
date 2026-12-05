import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";
import { is_proxyable_cloudinary_url } from "@/utils/media-url";

export class BaseControllerRequest extends BaseRequest {
  validated(route: string = this.ctx.endpoint): ValidatedResult {
    if (route.includes("change_language")) {
      return this._validate_change_language();
    }
    if (route.includes("delete_page_system_info")) {
      return this._validate_delete_page_system_info();
    }
    if (route.includes("download_song")) {
      return this._validate_download_song();
    }
    if (route.includes("client_ip")) {
      return this._validate_client_ip();
    }
    if (route.includes("proxy_audio")) {
      return this._validate_proxy_audio();
    }
    if (route.includes("chat")) {
      return this._validate_chat();
    }

    return this._unknown_route();
  }

  _validate_change_language(): ValidatedResult {
    return this._success_response({});
  }

  _validate_delete_page_system_info(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const records = data.records ?? [];
    return this._success_response({ records });
  }

  _validate_download_song(): ValidatedResult {
    const url = this._get_args("url");
    if (!this._require("url", url)) {
      return this._invalid(this._errors);
    }
    if (!is_proxyable_cloudinary_url(url)) {
      return this._invalid({ url: "Invalid media URL." });
    }
    return this._success_response({ url });
  }

  _validate_client_ip(): ValidatedResult {
    return this._success_response({});
  }

  _validate_proxy_audio(): ValidatedResult {
    const url = this._get_args("url");
    if (!this._require("url", url)) {
      return this._invalid(this._errors);
    }
    if (!is_proxyable_cloudinary_url(url)) {
      return this._invalid({ url: "Invalid media URL." });
    }

    const range_header = this.ctx.headers["range"] ?? null;
    return this._success_response({ url, range_header });
  }

  _validate_chat(): ValidatedResult {
    const data = this.ctx.json ?? {};
    const message = data.message ?? "";
    if (typeof message !== "string" || !message.trim()) {
      return this._invalid(this._errors);
    }
    let session_id = data.session_id ?? "";
    if (typeof session_id !== "string") {
      session_id = "";
    }
    return this._success_response({ message, session_id });
  }
}
