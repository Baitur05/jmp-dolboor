import { getTranslations } from "next-intl/server";

const STYLE: Record<string, { pill: string; dot: string }> = {
  PENDING: { pill: "bg-blue/10 text-blue", dot: "bg-blue live-dot" },
  ACCEPTED: { pill: "bg-success/10 text-success", dot: "bg-success" },
  NEEDS_REVISION: { pill: "bg-accent/25 text-warning", dot: "bg-warning" },
  REJECTED: { pill: "bg-danger/10 text-danger", dot: "bg-danger" },
  WITHDRAWN: { pill: "bg-ink/5 text-muted", dot: "bg-muted" },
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
