import { delete_company_roadmap_route } from "@/Controllers/api/CompanyRoadmapController";
import { with_admin } from "@/Controllers/api/activityLog";

export async function DELETE(request: Request, context: { params: Promise<{ roadmap_id: string }> }): Promise<Response> {
  const params = await context.params;
  return with_admin(request, async () => delete_company_roadmap_route(request, params.roadmap_id));
}
