import { delete_gallery_route } from "@/Controllers/api/GalleryController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ gallery_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_gallery_route(request, params.gallery_id));
}
