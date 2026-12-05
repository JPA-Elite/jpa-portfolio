import { HTTPStatus } from "@/core/configurations";
import { read_media_token } from "@/lib/media-token";
import { BaseRequest, type ValidatedResult } from "@/Requests/api/BaseRequest";

export class MediaRequest extends BaseRequest {
  validated_token(token: string): ValidatedResult {
    const payload = read_media_token(token);
    if (!payload) {
      return this._invalid(
        { token: "Invalid or expired media token." },
        HTTPStatus.FORBIDDEN,
      );
    }
    return this._success_response({
      path: payload.path,
      expires: payload.expires,
      name: payload.name ?? "",
    });
  }
}
