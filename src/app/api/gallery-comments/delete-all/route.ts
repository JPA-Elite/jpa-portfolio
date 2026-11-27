import { gallery_delete_all_comments_route } from "@/Controllers/api/GalleryCommentController";

export async function DELETE(request: Request): Promise<Response> {
  return gallery_delete_all_comments_route(request);
}
