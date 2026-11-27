import { chat_stream_route } from "@/Controllers/api/BaseController";

export async function POST(request: Request): Promise<Response> {
  return chat_stream_route(request);
}
