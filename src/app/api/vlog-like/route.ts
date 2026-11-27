import { add_vlog_like_route } from "@/Controllers/api/VlogLikeController";

export async function POST(request: Request): Promise<Response> {
  return add_vlog_like_route(request);
}
