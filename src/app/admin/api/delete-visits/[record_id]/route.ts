import { visits_delete_route } from "@/Controllers/api/DashboardController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ record_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => visits_delete_route(request, params.record_id));
}
