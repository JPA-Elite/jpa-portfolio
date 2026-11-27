import { comment_avatar_upload_route } from "@/Controllers/api/CommentAvatarController";

export async function POST(request: Request): Promise<Response> {
  return comment_avatar_upload_route(request);
}
