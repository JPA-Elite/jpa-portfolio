import { login_attempt_list_route } from "@/Controllers/api/LoginAttemptController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => login_attempt_list_route(request));
}
