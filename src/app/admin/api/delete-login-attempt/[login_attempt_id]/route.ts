import { delete_login_attempt_route } from "@/Controllers/api/LoginAttemptController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ login_attempt_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_login_attempt_route(request, params.login_attempt_id));
}
