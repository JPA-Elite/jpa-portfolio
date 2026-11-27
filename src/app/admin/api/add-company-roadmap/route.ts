import { add_company_roadmap_route } from "@/Controllers/api/CompanyRoadmapController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function POST(request: Request): Promise<Response> {
  return with_admin(request, async () => add_company_roadmap_route(request));
}
