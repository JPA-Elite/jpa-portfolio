import { NextResponse } from "next/server";
import { LOGIN_ACCESS_ERROR } from "@/constants/messages";
import { request_origin } from "@/lib/request-origin";
import { append_flash } from "@/security/flash";

export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/admin/login", request_origin(request)));
  append_flash(response, request, LOGIN_ACCESS_ERROR, "warning");
  return response;
}
