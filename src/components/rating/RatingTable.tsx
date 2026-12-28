import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatNumber } from "@/lib/i18n-helpers";
import type { RatingRow } from "@/lib/queries/rating";
import { FormGuide } from "./FormGuide";
import { RankChange } from "./RankChange";

/** Рейтинг: место, команда с полоской относительно первого места, баллы, изменение за неделю, последние задания. */
export function RatingTable({
  rows,
  showChange = true,
  leaderPoints = 0,
}: {
  rows: RatingRow[];
  showChange?: boolean;
  /** Баллы первого места, если оно показано не в таблице, а карточкой. */
  leaderPoints?: number;
}) {
  const locale = useLocale();
  const t = useTranslations("common");
  const r = useTranslations("rating");
  const showForm = rows.some((x) => x.form);
  const max = Math.max(1, leaderPoints, ...rows.map((x) => x.points));
  return (
    <div className="overflow-hidden rounded-3xl border border-ink/10 bg-surface">
      <table className="w-full border-collapse text-left">
        <thead className="sr-only sm:not-sr-only">
          <tr className="border-b border-ink/10 text-xs font-bold uppercase tracking-wider text-muted">
            <th scope="col" className="w-16 px-4 py-3 sm:px-6">{t("place")}</th>
            <th scope="col" className="px-2 py-3">{t("team")}</th>
            <th scope="col" className="hidden px-2 py-3 md:table-cell">{t("district")}</th>
            <th scope="col" className="px-4 py-3 text-right sm:px-6">{r("points")}</th>
            {showChange && <th scope="col" className="hidden w-24 px-4 py-3 text-right sm:table-cell sm:px-6">{r("change")}</th>}
            {showForm && <th scope="col" className="hidden px-6 py-3 lg:table-cell">{r("form")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.team.id} data-points={row.points} className="border-b border-ink/5 transition-colors last:border-b-0 hover:bg-paper/70">
              <td className="tnum display px-4 py-4 text-3xl text-muted sm:px-6">{row.rank}</td>
              {/* Название сжимается, чтобы колонка баллов не уходила за край рамки */}
              <td className="px-2 py-4 max-lg:w-full max-lg:max-w-0">
                <Link href={`/teams/${row.team.id}`} className="group flex items-center gap-3">
                  <TeamMark name={row.team.name} logoUrl={row.team.logoUrl} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold group-hover:underline">{row.team.name}</span>
                    <span className="block truncate text-sm text-muted">{row.team.school}</span>
                    <span className="mt-2 block h-1.5 max-w-xs overflow-hidden rounded-full bg-ink/5" aria-hidden="true">
                      <span className="grow-x block h-full rounded-full bg-forest" style={{ width: `${(row.points / max) * 100}%` }} />
                    </span>
                    {row.form && <FormGuide form={row.form} className="mt-3 lg:hidden" />}
                  </span>
                </Link>
              </td>
              <td className="hidden px-2 py-4 text-muted md:table-cell">{locale === "ru" ? row.team.districtRu : row.team.districtKy}</td>
              <td className="tnum px-4 py-4 text-right text-2xl font-extrabold tracking-tight sm:px-6">{formatNumber(row.points, locale)}</td>
              {showChange && (
                <td className="hidden px-4 py-4 text-right sm:table-cell sm:px-6">
                  <RankChange change={row.change} />
                </td>
              )}
              {showForm && (
                <td className="hidden px-6 py-4 lg:table-cell">
                  <FormGuide form={row.form ?? []} className="w-[10.25rem]" />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
