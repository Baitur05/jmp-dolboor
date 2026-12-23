"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changePasswordAction, type PasswordState } from "@/lib/actions/auth";

export function PasswordForm({ login }: { login: string }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      {/* Менеджер паролей узнаёт, для какого логина обновить запись */}
      <input type="text" name="username" autoComplete="username" value={login} readOnly className="hidden" aria-hidden="true" tabIndex={-1} />
      <div>
        <label htmlFor="current" className="label">{t("current")}</label>
        <input id="current" name="current" type="password" className="field" autoComplete="current-password" required maxLength={128} />
      </div>
      <div>
        <label htmlFor="password" className="label">{t("new")}</label>
        <input id="password" name="password" type="password" className="field" autoComplete="new-password" required minLength={8} maxLength={72} aria-describedby="password-hint" />
        <p id="password-hint" className="mt-1 text-muted">{t("newHint")}</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">{t("confirm")}</label>
        <input id="confirm" name="confirm" type="password" className="field" autoComplete="new-password" required minLength={8} maxLength={72} />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-danger">{t(`errors.${state.error}`)}</p>
      )}
      <button type="submit" className="btn-primary" disabled={pending}>{t("submit")}</button>
    </form>
  );
}
