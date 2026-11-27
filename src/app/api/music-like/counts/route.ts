import { music_like_counts_route } from "@/Controllers/api/MusicLikeController";

export async function GET(request: Request): Promise<Response> {
  return music_like_counts_route(request);
}
