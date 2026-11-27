import { delete_built_app_route } from "@/Controllers/api/BuiltAppController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ app_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_built_app_route(request, params.app_id));
}
