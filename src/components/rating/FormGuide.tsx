import { useLocale, useTranslations } from "next-intl";
import { FORM_LENGTH, type FormItem } from "@/lib/domain/form";

const MARK = "inline-flex aspect-square w-full items-center justify-center rounded-full";

/** Кружок результата: выполнено, не выполнено или задания ещё не было. */
export function FormMark({ state, title }: { state: "done" | "missed" | "none"; title?: string }) {
  if (state === "none") return <span title={title} className={`${MARK} border border-ink/15`} />;
  return (
    <span title={title} className={`${MARK} text-white ${state === "done" ? "bg-success" : "bg-danger"}`}>
      <svg viewBox="0 0 24 24" className="h-2/3 w-2/3" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={state === "done" ? "m6 12.5 4 4 8-9" : "m7 7 10 10M17 7 7 17"} />
      </svg>
    </span>
  );
}

/** Последние задания команды, от старых к новым — как «форма» в футбольной таблице. */
export function FormGuide({ form, className = "" }: { form: FormItem[]; className?: string }) {
  const locale = useLocale();
  const t = useTranslations("rating");
  const empty = Math.max(0, FORM_LENGTH - form.length);
  return (
    <span className={`block ${className}`}>
      <span className="sr-only">{t("formSummary", { done: form.filter((f) => f.done).length, total: form.length })}</span>
      <span aria-hidden="true" className="grid max-w-[10.25rem] grid-cols-6 gap-1">
        {Array.from({ length: empty }, (_, i) => (
          <FormMark key={i} state="none" title={t("formNone")} />
        ))}
        {form.map((f) => (
          <FormMark
            key={f.taskId}
            state={f.done ? "done" : "missed"}
            title={`${locale === "ru" ? f.titleRu : f.titleKy} — ${t(f.done ? "formDone" : "formMissed")}`}
          />
        ))}
      </span>
    </span>
  );
}

/** Подсказка под таблицей: что значат кружки. */
export function FormLegend() {
  const t = useTranslations("rating");
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
      {(["done", "missed", "none"] as const).map((state) => (
        <li key={state} className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-flex w-6"><FormMark state={state} /></span>
          {t(state === "done" ? "formDone" : state === "missed" ? "formMissed" : "formNone")}
        </li>
      ))}
    </ul>
  );
}
