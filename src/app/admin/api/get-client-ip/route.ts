import { get_client_ip_route } from "@/Controllers/api/BaseController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => get_client_ip_route(request));
}
