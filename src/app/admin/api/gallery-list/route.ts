import { gallery_list_route } from "@/Controllers/api/GalleryController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => gallery_list_route(request));
}
