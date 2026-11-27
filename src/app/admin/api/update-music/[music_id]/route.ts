import { update_music_route } from "@/Controllers/api/MusicController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function PUT(request: Request, context: { params: Promise<{ music_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => update_music_route(request, params.music_id));
}
