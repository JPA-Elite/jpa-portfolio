import { vlog_delete_comment_route } from "@/Controllers/api/VlogCommentController";

export async function DELETE(request: Request, context: { params: Promise<{ comment_id: string }> }): Promise<Response> {
  const params = await context.params;
  return vlog_delete_comment_route(request, params.comment_id);
}
