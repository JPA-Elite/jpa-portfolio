import { add_gallery_like_route } from "@/Controllers/api/GalleryLikeController";

export async function POST(request: Request): Promise<Response> {
  return add_gallery_like_route(request);
}
