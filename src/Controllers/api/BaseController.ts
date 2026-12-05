import { NextResponse } from "next/server";
import { HTTPStatus } from "@/core/configurations";
import { json_response } from "@/core/responses";
import {
  BaseControllerRequest,
} from "@/Requests/api/BaseControllerRequest";
import { buildRequestContext, type RequestContext } from "@/Requests/api/BaseRequest";
import { validation_error, validated_data } from "@/Controllers/api/validation";
import { chat_service, music_service } from "@/Controllers/api/services";
import { safe_filename_parts } from "@/utils/filenames";

export function _sse_event(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

async function _context(request: Request, endpoint: string): Promise<RequestContext> {
  return buildRequestContext(request, { endpoint });
}

export async function change_language_route(request: Request, lang_code: string = ""): Promise<Response> {
  const ctx = await _context(request, "api.change_language");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const url = new URL(request.url);
  const referer = ctx.headers["referer"] ?? "";

  let final_url: URL;
  try {
    final_url = referer ? new URL(referer) : new URL("/", url.origin);
  } catch {
    final_url = new URL("/", url.origin);
  }

  const params = final_url.searchParams;
  params.delete("search");

  const target = `${final_url.pathname}${params.toString() ? `?${params.toString()}` : ""}${final_url.hash}`;
  const response = NextResponse.redirect(new URL(target, final_url.origin));
  response.cookies.set("lang", lang_code, { path: "/", sameSite: "lax" });
  return response;
}

export async function delete_page_system_info_route(request: Request): Promise<Response> {
  const ctx = await _context(request, "api.delete_page_system_info");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const { visit_service } = await import("@/Controllers/api/services");
  const payload = await visit_service().delete_page_system_info(data.records ?? []);
  return json_response(payload);
}

export async function profile_config_route(): Promise<Response> {
  const service = chat_service();
  const qa_data = await service.get_qa_data();

  const response = json_response({ qaData: qa_data });
  response.headers.set("Cache-Control", "private, max-age=300, stale-while-revalidate=60");
  return response;
}

export async function chat_route(request: Request, site: string = "", base_url: string = ""): Promise<Response> {
  const ctx = await _context(request, "api.chat");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = chat_service(site, base_url);
  const reply = await service.resolve(data.message, null, data.session_id || null);

  return json_response(reply);
}

export async function chat_stream_route(
  request: Request,
  site: string = "",
  base_url: string = "",
): Promise<Response> {
  const ctx = await _context(request, "api.chat_stream");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const service = chat_service(site, base_url);

  const abort = new AbortController();
  const on_abort = (): void => {
    abort.abort();
  };
  request.signal.addEventListener("abort", on_abort);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(_sse_event({ type: "start" })));
      try {
        for await (const event of service.resolve_stream(
          data.message,
          null,
          data.session_id || null,
          abort.signal,
        )) {
          if (abort.signal.aborted) {
            break;
          }
          controller.enqueue(encoder.encode(_sse_event(event)));
        }
      } catch {
        if (!abort.signal.aborted) {
          try {
            controller.enqueue(encoder.encode(_sse_event({ type: "error" })));
          } catch {
            void 0;
          }
        }
      } finally {
        request.signal.removeEventListener("abort", on_abort);
      }
      try {
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch {
        void 0;
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function download_song_route(request: Request): Promise<Response> {
  const ctx = await _context(request, "api.download_song");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const url = data.url;
  const music = await music_service().get_music_by_url(url);

  let title = "download";
  let artist = "";
  if (music) {
    title = String(music.title ?? "Unknown");
    artist = String(music.artist ?? "Unknown");
  }

  const [fallback_base, utf8_quoted_base] = safe_filename_parts(title, artist);
  const fallback_name = `${fallback_base}.mp3`;
  const utf8_name = `${utf8_quoted_base}.mp3`;

  const upstream = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (upstream.status !== HTTPStatus.OK) {
    return json_response({ error: "Failed to download file" }, HTTPStatus.INTERNAL_SERVER_ERROR);
  }

  const content_type = upstream.headers.get("content-type") ?? "application/octet-stream";
  const content_disposition = `attachment; filename="${fallback_name}"; filename*=UTF-8''${utf8_name}`;

  return new Response(upstream.body, {
    status: HTTPStatus.OK,
    headers: {
      "Content-Disposition": content_disposition,
      "Content-Type": content_type,
    },
  });
}

export async function get_client_ip_route(request: Request): Promise<Response> {
  const ctx = await _context(request, "api.client_ip");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  return json_response({ ip: ctx.headers["x-forwarded-for"] ?? ctx.remote_addr });
}

const EXCLUDED_PROXY_HEADERS = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
]);

export async function proxy_audio_route(request: Request): Promise<Response> {
  const ctx = await _context(request, "api.proxy_audio");
  const result = new BaseControllerRequest(ctx).validated();
  const invalid = validation_error(result);
  if (invalid) {
    return invalid;
  }

  const data = validated_data(result);
  const headers: Record<string, string> = {};
  if (data.range_header) {
    headers.Range = String(data.range_header);
  }

  const upstream = await fetch(data.url, { headers, redirect: "follow" });

  const response_headers = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!EXCLUDED_PROXY_HEADERS.has(name.toLowerCase())) {
      response_headers.set(name, value);
    }
  });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: response_headers,
  });
}

