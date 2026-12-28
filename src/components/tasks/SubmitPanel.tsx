"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isStaffUser, useSessionUser } from "@/components/layout/useSessionUser";

/**
 * Блок отправки под заданием: команде — кнопка, гостю — вход, жюри и администратору — их разделы.
 * closed — почему отчёты не принимают: тогда кнопки отправки нет.
 */
export function SubmitPanel({ taskId, closed }: { taskId: string; closed?: string }) {
  const t = useTranslations("tasks");
  const user = useSessionUser();
  const staff = isStaffUser(user);
  if (closed && !staff) return <p className="panel mt-8 p-6 text-lg text-muted">{closed}</p>;
  return (
    <div className="mt-8 rounded-3xl bg-accent p-6 text-accent-ink">
      <p>{staff ? t("staffNote") : user ? t("teamNote") : t("loginToSubmit")}</p>
      {staff ? (
        <Link href={user?.role === "ADMIN" ? `/admin/tasks/${taskId}` : "/admin/review"} className="btn-primary mt-4">
          {user?.role === "ADMIN" ? t("editTask") : t("toReview")} →
        </Link>
      ) : (
        <Link href={`/cabinet/tasks/${taskId}`} className="btn-primary mt-4">{t("submit")} →</Link>
      )}
    </div>
  );
}
