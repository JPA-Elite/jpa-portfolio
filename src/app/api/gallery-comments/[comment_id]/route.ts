import { gallery_delete_comment_route } from "@/Controllers/api/GalleryCommentController";

export async function DELETE(request: Request, context: { params: Promise<{ comment_id: string }> }): Promise<Response> {
  const params = await context.params;
  return gallery_delete_comment_route(request, params.comment_id);
}
