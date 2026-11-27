import { get_gallery_likes_count_route } from "@/Controllers/api/GalleryLikeController";

export async function GET(request: Request): Promise<Response> {
  return get_gallery_likes_count_route(request);
}
