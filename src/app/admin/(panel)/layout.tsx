import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_ADMIN } from "@/constants/loginRoles";
import { SessionStore } from "@/security/session";

const FACE_VERIFIED_SESSION_KEY = "face_verified";
const FACE_PATH = "/admin/face-recognition";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await SessionStore.load();
  const user_id = session.get("user_id");

  if (!user_id || session.get("role") !== ROLE_ADMIN) {
    redirect("/admin/login-required");
  }

  const pathname = (await headers()).get("x-pathname") ?? "";
  if (!session.get(FACE_VERIFIED_SESSION_KEY) && pathname !== FACE_PATH) {
    redirect(FACE_PATH);
  }

  return <>{children}</>;
}
