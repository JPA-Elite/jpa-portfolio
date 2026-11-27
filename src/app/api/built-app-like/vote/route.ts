import { built_app_toggle_vote_route } from "@/Controllers/api/BuiltAppLikeController";

export async function POST(request: Request): Promise<Response> {
  return built_app_toggle_vote_route(request);
}
