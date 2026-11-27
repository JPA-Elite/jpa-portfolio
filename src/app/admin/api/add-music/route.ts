import { add_music_route } from "@/Controllers/api/MusicController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_music_route(request));
}
