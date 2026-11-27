import { clear_all_booking_requests_route } from "@/Controllers/api/BookingRequestController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request): Promise<Response> {
  return with_admin(request, async () => clear_all_booking_requests_route(request));
}
