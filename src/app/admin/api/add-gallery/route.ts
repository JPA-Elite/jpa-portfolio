import { add_gallery_route } from "@/Controllers/api/GalleryController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_gallery_route(request));
}
