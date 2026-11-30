import { admin_session_revoke_route } from "@/Controllers/api/AdminSessionController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ jti: string }> },
): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => admin_session_revoke_route(params.jti));
}
