import { music_categories_route } from "@/Controllers/api/MusicController";

export async function GET(request: Request): Promise<Response> {
  return music_categories_route();
}
