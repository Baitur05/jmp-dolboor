import { getLocale, getTranslations } from "next-intl/server";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import { REASON } from "@/lib/domain/points";
import { getTeamPointsHistory, requireCabinet } from "@/lib/queries/cabinet";

export default async function PointsPage() {
  const ctx = await requireCabinet();
  const [t, c, locale, entries] = await Promise.all([
    getTranslations("cabinet.points"),
    getTranslations("common"),
    getLocale(),
    getTeamPointsHistory(ctx.team.id),
  ]);
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const describe = (e: (typeof entries)[number]) => {
    const task = e.submission ? loc(e.submission.task, "title", locale) : "";
    if (e.reversesId) return t("reversal", { reason: e.reason });
    if (e.reason === REASON.accepted) return t("accepted", { task });
    if (e.reason === REASON.speedBonus) return t("speedBonus", { task });
    return `${t("manual")}: ${e.reason}`;
  };
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
        <p className="rounded-3xl bg-forest px-6 py-4 text-right text-white">
          <span className="block text-sm font-semibold uppercase tracking-wider text-white/75">{t("total")}</span>
          <span className="tnum display text-5xl text-accent">{formatNumber(total, locale)}</span>
        </p>
      </div>
      {entries.length === 0 ? (
        <p className="panel mt-6 p-10 text-center text-muted">{t("none")}</p>
      ) : (
        <div className="panel mt-6 overflow-hidden">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-ink/10 text-xs font-bold uppercase tracking-wider text-muted">
              <th scope="col" className="hidden px-5 py-3 sm:table-cell sm:px-6">{c("date")}</th>
              <th scope="col" className="px-5 py-3 sm:px-2">{t("reason")}</th>
              <th scope="col" className="px-5 py-3 text-right sm:px-6">{t("amount")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-ink/5 last:border-b-0">
                <td className="hidden whitespace-nowrap px-5 py-4 text-sm font-semibold text-muted sm:table-cell sm:px-6">{formatDate(e.createdAt, locale, { day: "numeric", month: "short" })}</td>
                <td className="py-4 pl-5 pr-2 sm:pl-2">
                  {describe(e)}
                  <span className="mt-1 block text-sm font-semibold text-muted sm:hidden">{formatDate(e.createdAt, locale, { day: "numeric", month: "short" })}</span>
                </td>
                <td className={`tnum px-5 py-4 text-right text-2xl font-extrabold tracking-tight sm:px-6 ${e.amount < 0 ? "text-danger" : "text-forest"}`}>
                  {e.amount > 0 ? "+" : ""}
                  {e.amount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  );
}
