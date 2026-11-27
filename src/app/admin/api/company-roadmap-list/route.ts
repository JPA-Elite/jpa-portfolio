import { company_roadmap_list_route } from "@/Controllers/api/CompanyRoadmapController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function GET(request: Request): Promise<Response> {
  return with_admin(request, async () => company_roadmap_list_route(request));
}
