import { music_like_counts_batch_route } from "@/Controllers/api/MusicLikeController";

export async function GET(request: Request): Promise<Response> {
  return music_like_counts_batch_route(request);
}
