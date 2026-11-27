import { admin_otp_verify_route } from "@/Controllers/api/AdminOtpController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_otp_verify_route(request));
}
