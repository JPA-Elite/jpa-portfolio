import { gallery_comments_route } from "@/Controllers/api/GalleryCommentController";

export async function GET(request: Request): Promise<Response> {
  return gallery_comments_route(request);
}

export async function POST(request: Request): Promise<Response> {
  return gallery_comments_route(request);
}
