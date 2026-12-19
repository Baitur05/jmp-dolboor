"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { loginAction, type LoginState } from "@/lib/actions/auth";

export function LoginForm({ next }: { next?: string }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  return (
    <form action={action} className="grid gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <label htmlFor="login" className="label">{t("login")}</label>
        <input id="login" name="login" className="field" autoComplete="username" autoCapitalize="none" required maxLength={64} />
      </div>
      <div>
        <label htmlFor="password" className="label">{t("password")}</label>
        <input id="password" name="password" type="password" className="field" autoComplete="current-password" required maxLength={128} />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/5 p-3 text-danger">
          {state.error === "rate_limited" ? t("rateLimited") : t("invalid")}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={pending}>
        {t("submit")}
      </button>
    </form>
  );
}
