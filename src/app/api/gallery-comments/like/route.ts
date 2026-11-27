import { gallery_like_comment_route } from "@/Controllers/api/GalleryCommentController";

export async function POST(request: Request): Promise<Response> {
  return gallery_like_comment_route(request);
}
