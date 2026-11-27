import { booking_send_route } from "@/Controllers/api/BookingController";

export async function POST(request: Request): Promise<Response> {
  return booking_send_route(request);
}
