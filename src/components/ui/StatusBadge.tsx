import { getTranslations } from "next-intl/server";

const STYLE: Record<string, { pill: string; dot: string }> = {
  PENDING: { pill: "bg-[color-mix(in_oklab,var(--jmp-blue)_12%,white)] text-blue", dot: "bg-blue live-dot" },
  ACCEPTED: { pill: "bg-[color-mix(in_oklab,var(--jmp-success)_12%,white)] text-success", dot: "bg-success" },
  NEEDS_REVISION: { pill: "bg-[color-mix(in_oklab,var(--jmp-accent)_30%,white)] text-warning", dot: "bg-warning" },
  REJECTED: { pill: "bg-[color-mix(in_oklab,var(--jmp-danger)_10%,white)] text-danger", dot: "bg-danger" },
  WITHDRAWN: { pill: "bg-[color-mix(in_oklab,var(--jmp-ink)_6%,white)] text-muted", dot: "bg-muted" },
};

export async function StatusBadge({ status }: { status: string }) {
  const e = await getTranslations("enums");
  const s = STYLE[status] ?? STYLE.WITHDRAWN;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${s.pill}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {e(`submissionStatus.${status}`)}
    </span>
  );
}
