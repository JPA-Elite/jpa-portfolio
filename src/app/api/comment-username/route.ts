import { comment_username_route } from "@/Controllers/api/UserDisplayNameController";

export async function GET(request: Request): Promise<Response> {
  return comment_username_route(request);
}

export async function POST(request: Request): Promise<Response> {
  return comment_username_route(request);
}
