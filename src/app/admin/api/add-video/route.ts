import { add_video_route } from "@/Controllers/api/VideoController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_video_route(request));
}
