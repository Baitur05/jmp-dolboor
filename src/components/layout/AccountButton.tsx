"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type SessionUser = { name?: string | null; role?: string };

/**
 * Клиентская кнопка входа: сессию читаем на клиенте,
 * чтобы публичные страницы оставались статическими (ISR).
 */
export function AccountButton({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("nav");
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => alive && setUser(s?.user ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const cls = compact ? "btn-accent w-full" : "btn-accent";
  if (!user) {
    return (
      <Link href="/login" className={cls}>
        {t("login")}
      </Link>
    );
  }
  const staff = user.role === "ADMIN" || user.role === "JURY";
  return (
    <Link href={staff ? "/admin" : "/cabinet"} className={cls}>
      {staff ? t("admin") : t("cabinet")}
    </Link>
  );
}
