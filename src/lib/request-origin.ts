export function request_origin(request: Request): string {
  const url = new URL(request.url);
  const forwarded_proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const scheme = forwarded_proto || url.protocol.replace(":", "");
  const host = (request.headers.get("host") || url.host).trim().toLowerCase();
  return `${scheme}://${host}`;
}
