import { download_song_route } from "@/Controllers/api/BaseController";

export async function GET(request: Request): Promise<Response> {
  return download_song_route(request);
}
