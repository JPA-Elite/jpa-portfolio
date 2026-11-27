import { vlog_like_comment_route } from "@/Controllers/api/VlogCommentController";

export async function POST(request: Request): Promise<Response> {
  return vlog_like_comment_route(request);
}
