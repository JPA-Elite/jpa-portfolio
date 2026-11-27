import { get_gallery_likes_counts_batch_route } from "@/Controllers/api/GalleryLikeController";

export async function GET(request: Request): Promise<Response> {
  return get_gallery_likes_counts_batch_route(request);
}
