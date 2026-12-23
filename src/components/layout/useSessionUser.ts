"use client";

import { useEffect, useState } from "react";

export type SessionUser = { name?: string | null; role?: string };

/**
 * Кто вошёл — узнаём на клиенте, чтобы публичные страницы оставались статическими (ISR).
 * undefined — ещё загружается, null — гость.
 */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => alive && setUser(s?.user ?? null))
      .catch(() => alive && setUser(null));
    return () => {
      alive = false;
    };
  }, []);
  return user;
}

export const isStaffUser = (u: SessionUser | null | undefined) => u?.role === "ADMIN" || u?.role === "JURY";
