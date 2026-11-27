import { music_list_route } from "@/Controllers/api/MusicController";

export async function GET(request: Request): Promise<Response> {
  return music_list_route(request);
}
