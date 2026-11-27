import { change_language_route } from "@/Controllers/api/BaseController";

export async function GET(request: Request, context: { params: Promise<{ lang_code: string }> }): Promise<Response> {
  const params = await context.params;
  return change_language_route(request, params.lang_code);
}
