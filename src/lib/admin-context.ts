import { SessionStore } from "@/security/session";
import { read_flashes, type FlashMessage } from "@/security/flash";

const DEFAULT_AVATAR = "/static/admin/assets/img/admin.png";

export type AdminShellContext = {
  username: string;
  avatar: string;
  messages: FlashMessage[];
  session: SessionStore;
};

export async function get_admin_context(): Promise<AdminShellContext> {
  const session = await SessionStore.load();
  const messages = await read_flashes();
  return {
    username: String(session.get("username") || "Admin"),
    avatar: String(session.get("profile_image") || DEFAULT_AVATAR),
    messages,
    session,
  };
}
