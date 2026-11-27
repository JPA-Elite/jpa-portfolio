import { clear_all_visitors_route } from "@/Controllers/api/DashboardController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request): Promise<Response> {
  return with_admin(request, async () => clear_all_visitors_route(request));
}
