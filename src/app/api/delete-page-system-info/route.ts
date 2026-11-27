import { delete_page_system_info_route } from "@/Controllers/api/BaseController";

export async function DELETE(request: Request): Promise<Response> {
  return delete_page_system_info_route(request);
}
