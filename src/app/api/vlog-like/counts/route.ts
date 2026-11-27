import { get_vlog_likes_count_route } from "@/Controllers/api/VlogLikeController";

export async function GET(request: Request): Promise<Response> {
  return get_vlog_likes_count_route(request);
}
