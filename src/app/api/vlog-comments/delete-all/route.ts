import { vlog_delete_all_comments_route } from "@/Controllers/api/VlogCommentController";

export async function DELETE(request: Request): Promise<Response> {
  return vlog_delete_all_comments_route(request);
}
