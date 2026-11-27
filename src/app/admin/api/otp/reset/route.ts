import { admin_otp_reset_route } from "@/Controllers/api/AdminOtpController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_otp_reset_route(request));
}
