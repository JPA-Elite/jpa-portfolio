import { update_key_project_route } from "@/Controllers/api/KeyProjectController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function PUT(request: Request, context: { params: Promise<{ project_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => update_key_project_route(request, params.project_id));
}
