"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { appealSubmission, withdrawSubmission, type SubmissionError } from "@/lib/actions/submissions";

export function WithdrawButton({ id }: { id: string }) {
  const t = useTranslations("cabinet");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        className="btn-ghost text-danger hover:border-danger"
        disabled={pending}
        onClick={() => {
          if (!confirm(t("reports.withdrawConfirm"))) return;
          start(async () => {
            const r = await withdrawSubmission(id);
            if (r.ok) router.refresh();
            else setError(t(`form.errors.${r.error as SubmissionError}`));
          });
        }}
      >
        {t("reports.withdraw")}
      </button>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
    </div>
  );
}

export function AppealForm({ id }: { id: string }) {
  const t = useTranslations("cabinet");
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="panel grid gap-3 p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await appealSubmission(id, text);
          if (r.ok) router.refresh();
          else setError(t(`form.errors.${r.error as SubmissionError}`));
        });
      }}
    >
      <h2 className="text-2xl font-extrabold tracking-tight">{t("reports.appealTitle")}</h2>
      <p className="text-sm text-muted">{t("reports.appealHint")}</p>
      <label htmlFor="appeal" className="sr-only">{t("reports.appealTitle")}</label>
      <textarea id="appeal" className="field min-h-28" value={text} onChange={(e) => setText(e.target.value)} minLength={10} maxLength={1000} required />
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button type="submit" className="btn-primary" disabled={pending || text.trim().length < 10}>{t("reports.appealSend")}</button>
    </form>
  );
}
