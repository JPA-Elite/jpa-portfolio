import { update_profile_route } from "@/Controllers/api/AuthController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => update_profile_route(request));
}
