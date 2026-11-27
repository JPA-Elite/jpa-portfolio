import { admin_otp_email_get_route, admin_otp_email_save_route } from "@/Controllers/api/AdminOtpController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_otp_email_get_route(request));
}

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => admin_otp_email_save_route(request));
}
