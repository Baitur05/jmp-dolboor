"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isStaffUser, useSessionUser } from "./useSessionUser";

/**
 * Клиентская кнопка входа: сессию читаем на клиенте,
 * чтобы публичные страницы оставались статическими (ISR).
 */
export function AccountButton({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("nav");
  const user = useSessionUser();

  const cls = compact ? "btn-accent w-full" : "btn-accent";
  if (!user) {
    return (
      <Link href="/login" className={cls}>
        {t("login")}
      </Link>
    );
  }
  const staff = isStaffUser(user);
  return (
    <Link href={staff ? "/admin" : "/cabinet"} className={cls}>
      {staff ? t("admin") : t("cabinet")}
    </Link>
  );
}
