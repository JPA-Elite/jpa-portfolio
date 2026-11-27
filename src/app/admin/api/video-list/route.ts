import { video_list_route } from "@/Controllers/api/VideoController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => video_list_route(request));
}
