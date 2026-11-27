import { admin_face_register_route } from "@/Controllers/api/AdminFaceController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_face_register_route(request));
}
