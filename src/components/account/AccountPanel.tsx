import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { PasswordForm } from "./PasswordForm";

/** Смена своего пароля: одинаковая в кабинете команды и в админке. */
export async function AccountPanel({ userId, changed }: { userId: string; changed: boolean }) {
  const [t, user] = await Promise.all([
    getTranslations("account"),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { login: true } }),
  ]);
  return (
    <div className="max-w-md">
      <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
      <p className="mb-6 mt-2 text-muted">{t("lead", { login: user.login })}</p>
      {changed && (
        <p role="status" className="mb-4 rounded-md border border-success/40 bg-success/5 p-3 text-success">{t("changed")}</p>
      )}
      <div className="panel p-5 sm:p-6">
        <PasswordForm login={user.login} />
      </div>
    </div>
  );
}
