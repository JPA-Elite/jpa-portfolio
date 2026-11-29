import { json_response } from "@/core/responses";
import { AuthRequest } from "@/Requests/api/AuthRequest";
import { buildRequestContext } from "@/Requests/api/BaseRequest";
import { validation_error } from "@/Controllers/api/validation";
import { auth_service } from "@/Controllers/api/services";

export async function update_profile_route(request: Request): Promise<Response> {
  const ctx = await buildRequestContext(request, { endpoint: "api.update_profile" });
  const result = new AuthRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const service = auth_service();
  const outcome = await service.update_profile({
    user_id: ctx.form.user_id ?? ctx.json?.user_id ?? null,
    username: ctx.form.username ?? ctx.json?.username ?? null,
    password: ctx.form.password ?? ctx.json?.password ?? null,
    profile_image_file: ctx.files.profile_image_file?.[0] ?? ctx.files.profile_image?.[0] ?? null,
    existing_profile_image: ctx.form.existing_profile_image ?? null,
  });

  // Sync session with updated profile data
  if (outcome.status === "ok") {
    try {
      const { SessionStore } = await import("@/security/session");
      const session = await SessionStore.load();
      if (outcome.username) session.set("username", outcome.username);
      if (outcome.profile_image) session.set("profile_image", outcome.profile_image);
      await session.save();
    } catch {
      // Session sync is best-effort
    }
  }

  return json_response(
    {
      ok: outcome.status === "ok",
      message: outcome.message,
      ...(outcome.username ? { username: outcome.username } : {}),
    },
    outcome.status_code,
  );
}
