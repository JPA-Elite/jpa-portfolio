import { NextResponse } from "next/server";

export function GET(request: Request): Response {
  return NextResponse.redirect(new URL("/portfolio", request.url), 301);
}
