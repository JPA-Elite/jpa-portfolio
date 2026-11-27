import { add_built_app_route } from "@/Controllers/api/BuiltAppController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_built_app_route(request));
}
