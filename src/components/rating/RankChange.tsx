import { getTranslations } from "next-intl/server";

export async function RankChange({ change }: { change: number | null }) {
  const t = await getTranslations("rating");
  if (change === null) {
    return <span className="inline-flex rounded-full bg-blue/10 px-2.5 py-0.5 text-xs font-bold uppercase text-blue">{t("changeNew")}</span>;
  }
  if (change === 0) {
    return (
      <span className="inline-flex min-w-10 justify-center rounded-full bg-ink/5 px-2.5 py-0.5 text-muted" title={t("changeSame")}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t("changeSame")}</span>
      </span>
    );
  }
  const up = change > 0;
  const label = up ? t("changeUp", { count: change }) : t("changeDown", { count: -change });
  return (
    <span
      className={`tnum inline-flex min-w-10 items-center justify-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold ${
        up ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
      }`}
      title={label}
    >
      <span aria-hidden="true">{up ? "↑" : "↓"}</span>
      <span aria-hidden="true">{Math.abs(change)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
