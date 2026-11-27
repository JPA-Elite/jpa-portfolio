import { delete_booking_request_route } from "@/Controllers/api/BookingRequestController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ booking_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_booking_request_route(request, params.booking_id));
}
