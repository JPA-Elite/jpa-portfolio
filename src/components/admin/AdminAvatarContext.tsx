"use client";

import { createContext, useContext, useState } from "react";

type AdminAvatarContextValue = {
  avatar: string;
  setAvatar: (src: string) => void;
};

const AdminAvatarContext = createContext<AdminAvatarContextValue | null>(null);

export function AdminAvatarProvider({ initialAvatar, children }: { initialAvatar: string; children: React.ReactNode }) {
  const [avatar, setAvatar] = useState(initialAvatar);
  return (
    <AdminAvatarContext.Provider value={{ avatar, setAvatar }}>
      {children}
    </AdminAvatarContext.Provider>
  );
}

export function useAdminAvatar() {
  const ctx = useContext(AdminAvatarContext);
  if (!ctx) throw new Error("useAdminAvatar must be used within AdminAvatarProvider");
  return ctx;
}
