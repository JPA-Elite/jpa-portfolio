import { comment_avatar_route } from "@/Controllers/api/CommentAvatarController";

export async function GET(request: Request): Promise<Response> {
  return comment_avatar_route(request);
}

export async function POST(request: Request): Promise<Response> {
  return comment_avatar_route(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return comment_avatar_route(request);
}
