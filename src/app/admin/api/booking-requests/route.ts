import { booking_request_list_route } from "@/Controllers/api/BookingRequestController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => booking_request_list_route(request));
}
