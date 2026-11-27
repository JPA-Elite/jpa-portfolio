import { delete_key_project_route } from "@/Controllers/api/KeyProjectController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ project_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_key_project_route(request, params.project_id));
}
