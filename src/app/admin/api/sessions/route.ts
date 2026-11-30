import { admin_session_list_route } from "@/Controllers/api/AdminSessionController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_session_list_route());
}
