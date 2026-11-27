import { key_project_list_route } from "@/Controllers/api/KeyProjectController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => key_project_list_route(request));
}
