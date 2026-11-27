import { update_gallery_route } from "@/Controllers/api/GalleryController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function PUT(request: Request, context: { params: Promise<{ gallery_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => update_gallery_route(request, params.gallery_id));
}
