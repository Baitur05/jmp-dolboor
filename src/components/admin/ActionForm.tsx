"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { FormState } from "@/lib/admin/form";

type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
  /** Стиль кнопки: primary | accent | ghost | danger. */
  variant?: "primary" | "accent" | "ghost" | "danger";
  /** Текст подтверждения перед отправкой (необратимые действия). */
  confirm?: string;
  resetOnSuccess?: boolean;
  successLabel?: string;
  /** Кнопка во всю ширину на телефоне. */
  wide?: boolean;
};

// Полные имена классов — чтобы Tailwind их увидел при сборке
const VARIANT = { primary: "btn-primary", accent: "btn-accent", ghost: "btn-ghost", danger: "btn-danger" } as const;

/**
 * Универсальная форма админки: серверное действие, ошибки и
 * одноразовый показ паролей. Валидация — всегда на сервере (zod).
 */
export function ActionForm({ action, children, submitLabel, className, variant = "primary", confirm, resetOnSuccess, successLabel, wide = true }: Props) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  // Скачивание файла, пришедшего в ответе (экспорт, список логинов)
  useEffect(() => {
    if (!state?.download) return;
    const { filename, mime, base64 } = state.download;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [state]);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className ?? "grid grid-cols-1 gap-4"}
      onSubmit={(e) => {
        // Сами запускаем действие: форму с action React очищает после ответа, и при ошибке введённое пропало бы
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={`${VARIANT[variant]} ${wide ? "w-full sm:w-auto" : ""}`}>
          {pending ? t("saving") : submitLabel}
        </button>
        <span aria-live="polite" className="text-sm font-semibold">
          {state?.error && <span className="text-danger">{t(`errors.${state.error}` as "errors.INVALID")}</span>}
          {state?.ok && !state.credentials && (
            <span className="text-success">
              {successLabel ?? t("saved")}
              {typeof state.count === "number" ? ` · ${state.count}` : ""}
            </span>
          )}
        </span>
      </div>
      {state?.issues && state.issues.length > 0 && (
        <ul className="grid grid-cols-1 gap-1 rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          {state.issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      {state?.credentials && state.credentials.length > 0 && (
        <div role="status" className="rise rounded-2xl bg-accent p-5 text-accent-ink">
          <p className="font-bold">{t("credentials.title")}</p>
          <p className="text-sm">{t("credentials.once")}</p>
          <ul className="mt-3 grid grid-cols-1 gap-2">
            {state.credentials.map((c) => (
              <li key={c.login} className="rounded-xl bg-night px-4 py-2 text-white">
                <span className="block text-sm text-white/70">
                  {c.name}
                  {c.team ? ` · ${c.team}` : ""}
                </span>
                <span className="tnum select-all font-mono text-lg">
                  {c.login} / {c.password}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
