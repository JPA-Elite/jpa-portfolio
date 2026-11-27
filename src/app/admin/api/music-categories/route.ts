import { music_categories_route } from "@/Controllers/api/MusicController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => music_categories_route());
}
