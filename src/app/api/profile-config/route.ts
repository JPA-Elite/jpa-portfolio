import { profile_config_route } from "@/Controllers/api/BaseController";

export async function GET(request: Request): Promise<Response> {
  return profile_config_route();
}
