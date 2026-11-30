import { ActivityLogService } from "@/Services/ActivityLogService";
import { ActivityLogRepository } from "@/Repositories/ActivityLogRepository";
import { enforce_admin_api_rate_limit } from "@/security/admin_api_guard";
import { admin_login_required, type AdminHandler } from "@/security/middleware";
import { SessionStore } from "@/security/session";

export const ACTIVITY_LOG_SKIP_PATHS = new Set([
  "/admin/api/delete-activity",
  "/admin/api/clear-all-activity",
]);

export async function log_admin_activity(
  request: Request,
  response: Response,
  session: SessionStore,
): Promise<void> {
  try {
    const url = new URL(request.url);
    const path = url.pathname;

    if (ACTIVITY_LOG_SKIP_PATHS.has(path)) {
      return;
    }
    if (!path.startsWith("/admin/api/")) {
      return;
    }
    if (!["POST", "PUT", "DELETE"].includes(request.method)) {
      return;
    }

    const entry: Record<string, any> = {
      timestamp: `${new Date().toISOString().split(".")[0]}Z`,
      method: request.method,
      path,
      status_code: response.status,
      remote_addr: request.headers.get("x-forwarded-for") ?? null,
    };

    try {
      const body = await request.clone().json();
      if (body) {
        entry.body = body;
      }
    } catch {
      void 0;
    }

    const user_id = session.get("user_id");
    if (user_id) {
      entry.user_id = user_id;
    }

    await new ActivityLogService(new ActivityLogRepository()).log_admin_activity(entry);
  } catch {
    void 0;
  }
}

export async function with_admin(
  request: Request,
  handler: AdminHandler,
): Promise<Response> {
  return admin_login_required(request, async (req, session) => {
    const identity = String(session.get("user_id") ?? "anonymous");
    const limited = await enforce_admin_api_rate_limit(identity);
    if (limited) {
      return limited;
    }

    const response = await handler(req, session);
    await log_admin_activity(req, response, session);
    return response;
  });
}
