import { chat_route } from "@/Controllers/api/BaseController";

export async function POST(request: Request): Promise<Response> {
  return chat_route(request);
}
