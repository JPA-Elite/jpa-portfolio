import { music_toggle_vote_route } from "@/Controllers/api/MusicLikeController";

export async function POST(request: Request): Promise<Response> {
  return music_toggle_vote_route(request);
}
