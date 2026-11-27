import { built_app_list_route } from "@/Controllers/api/BuiltAppController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => built_app_list_route(request));
}
