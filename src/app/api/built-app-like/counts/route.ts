import { built_app_like_counts_route } from "@/Controllers/api/BuiltAppLikeController";

export async function GET(request: Request): Promise<Response> {
  return built_app_like_counts_route(request);
}
