import { HTTPStatus } from "@/core/configurations";
import { ok_error_response, ok_response } from "@/core/responses";
import { AdminFaceRequest } from "@/Requests/api/AdminFaceRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { auth_service } from "@/Controllers/api/services";
import { SessionStore } from "@/security/session";
import { append_flash } from "@/security/flash";
import { FACE_VERIFIED_SESSION_KEY } from "@/security/middleware";
import { FACE_THRESHOLD_L1, face_backend } from "@/utils/faceRecognition";

function _utc_now_iso(): string {
  return `${new Date().toISOString().split(".")[0]}Z`;
}

async function _build_crops(image_b64_list: string[]): Promise<Uint8Array[]> {
  const backend = face_backend();
  const crops: Uint8Array[] = [];

  for (const image_b64 of image_b64_list) {
    const image = await backend.decode_image(image_b64);
    const face_crop = await backend.detect_and_crop_face(image);
    crops.push(await backend.normalize_face(face_crop));
  }

  return crops;
}

export async function admin_face_register_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_face_register" });
  const result = new AdminFaceRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const b64_list = validated_data(result).image_b64_list as string[];
    const crops = await _build_crops(b64_list);

    if (!crops.length) {
      return ok_error_response("No valid face crops captured");
    }

    const backend = face_backend();
    const length = crops[0].length;
    const reference = new Uint8Array(length);
    for (let index = 0; index < length; index += 1) {
      const values = crops.map((crop) => crop[index]).sort((a, b) => a - b);
      const middle = Math.floor(values.length / 2);
      reference[index] =
        values.length % 2 === 0
          ? Math.round((values[middle - 1] + values[middle]) / 2)
          : values[middle];
    }

    const face_crop_b64 = await backend.encode_crop_to_b64(reference);

    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    await auth_service().save_face_reference(String(user_id), face_crop_b64, _utc_now_iso());

    const response = ok_response("Face reference registered");
    append_flash(response, request, "Face reference registered successfully.", "success");
    return response;
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_face_records_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_face_records" });
  const result = new AdminFaceRequest(ctx).validated();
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

    const user_doc: any = await auth_service().get_face_records(String(user_id));

    const registered_at = user_doc.face_last_registered_at;
    const verified_at = user_doc.face_last_verified_at;
    const distance = user_doc.face_last_verify_distance;

    const rows: Record<string, unknown>[] = [];
    if (registered_at) {
      rows.push({ status: "Registered", distance: null, timestamp: registered_at });
    }
    if (verified_at) {
      rows.push({ status: "Verified", distance, timestamp: verified_at });
    }

    return ok_response(null, HTTPStatus.OK, { rows });
  } catch (error) {
    return ok_error_response(String(error));
  }
}

export async function admin_face_verify_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.admin_face_verify" });
  const result = new AdminFaceRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  try {
    const b64_list = validated_data(result).image_b64_list as string[];
    const crops = await _build_crops(b64_list);

    if (!crops.length) {
      return ok_error_response("No valid face crops captured");
    }

    const session = await SessionStore.load();
    const user_id = session.get("user_id");
    if (!user_id) {
      return ok_error_response("Not authenticated", HTTPStatus.UNAUTHORIZED);
    }

    const user_doc: any = await auth_service().get_face_records(String(user_id));
    const ref_crop_b64 = user_doc?.face_reference_crop_b64;
    if (!ref_crop_b64) {
      return ok_error_response("No registered face found. Please register first.");
    }

    const backend = face_backend();
    const ref_gray_160 = await backend.b64_png_to_gray_160(ref_crop_b64);

    const distances: number[] = [];
    for (const crop of crops) {
      distances.push(await backend.l1_distance(crop, ref_gray_160));
    }
    const dist = Math.min(...distances);

    if (dist > FACE_THRESHOLD_L1) {
      return ok_error_response("Face does not match. Please try again.", HTTPStatus.FORBIDDEN, {
        distance: dist,
      });
    }

    await auth_service().mark_face_verified(String(user_id), _utc_now_iso(), dist);

    session.set(FACE_VERIFIED_SESSION_KEY, true);
    session.pop("_admin_otp_pending", null);
    await session.save();

    const response = ok_response("Face verified", HTTPStatus.OK, { distance: dist });
    append_flash(response, request, "Face verified. Welcome to the admin panel.", "success");
    return response;
  } catch (error) {
    return ok_error_response(String(error));
  }
}
