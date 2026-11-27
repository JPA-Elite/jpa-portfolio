import { admin_face_records_route } from "@/Controllers/api/AdminFaceController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_face_records_route(request));
}
