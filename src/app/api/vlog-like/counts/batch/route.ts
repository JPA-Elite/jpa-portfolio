import { get_vlog_likes_counts_batch_route } from "@/Controllers/api/VlogLikeController";

export async function GET(request: Request): Promise<Response> {
  return get_vlog_likes_counts_batch_route(request);
}
