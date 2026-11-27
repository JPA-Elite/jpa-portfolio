import { vlog_comments_route } from "@/Controllers/api/VlogCommentController";

export async function GET(request: Request): Promise<Response> {
  return vlog_comments_route(request);
}

export async function POST(request: Request): Promise<Response> {
  return vlog_comments_route(request);
}
