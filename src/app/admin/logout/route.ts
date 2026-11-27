import { NextResponse } from "next/server";
import { LOGOUT_SUCCESS_MSG } from "@/constants/messages";
import { SessionStore } from "@/security/session";
import { append_flash } from "@/security/flash";

export async function GET(request: Request) {
  const session = await SessionStore.load();
  await session.destroy();

  const response = NextResponse.redirect(new URL("/admin/login", request.url));
  append_flash(response, request, LOGOUT_SUCCESS_MSG, "success");
  return response;
}
