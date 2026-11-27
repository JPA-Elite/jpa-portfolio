import { visits_info_route } from "@/Controllers/api/DashboardController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => visits_info_route(request));
}
