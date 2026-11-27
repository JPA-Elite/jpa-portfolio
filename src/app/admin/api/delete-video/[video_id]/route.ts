import { delete_video_route } from "@/Controllers/api/VideoController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ video_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_video_route(request, params.video_id));
}
