"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { markNotificationsRead } from "@/lib/actions/team";

export function MarkRead() {
  const t = useTranslations("cabinet.notifications");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-ghost" disabled={pending} onClick={() => start(async () => { await markNotificationsRead(); router.refresh(); })}>
      {t("markRead")}
    </button>
  );
}
