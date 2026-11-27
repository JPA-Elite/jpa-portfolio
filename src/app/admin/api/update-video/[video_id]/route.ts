import { update_video_route } from "@/Controllers/api/VideoController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function PUT(request: Request, context: { params: Promise<{ video_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => update_video_route(request, params.video_id));
}
