import { NextResponse } from "next/server";

export function GET(request: Request): Response {
  return NextResponse.redirect(new URL("/build", request.url), 301);
}
