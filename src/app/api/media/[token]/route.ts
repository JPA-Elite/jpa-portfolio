import { media_route } from "@/Controllers/api/MediaController";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type MediaRouteContext = { params: Promise<{ token: string }> };

async function handle(request: Request, context: MediaRouteContext): Promise<Response> {
  const params = await context.params;
  return media_route(request, params.token);
}

export async function GET(request: Request, context: MediaRouteContext): Promise<Response> {
  return handle(request, context);
}

export async function HEAD(request: Request, context: MediaRouteContext): Promise<Response> {
  return handle(request, context);
}
