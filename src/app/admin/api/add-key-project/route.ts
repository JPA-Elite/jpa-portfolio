import { add_key_project_route } from "@/Controllers/api/KeyProjectController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_key_project_route(request));
}
