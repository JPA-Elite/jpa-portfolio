import { proxy_audio_route } from "@/Controllers/api/BaseController";

export async function GET(request: Request): Promise<Response> {
  return proxy_audio_route(request);
}
