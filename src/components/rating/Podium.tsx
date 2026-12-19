import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatNumber } from "@/lib/i18n-helpers";
import type { RatingRow } from "@/lib/queries/rating";

const MEDAL = ["var(--jmp-gold)", "var(--jmp-silver)", "var(--jmp-bronze)"];

/**
 * Топ-3. На телефоне — 1, 2, 3 сверху вниз; на широком экране — 2-1-3,
 * лидер — тёмная панель выше остальных.
 */
export async function Podium({ rows }: { rows: RatingRow[] }) {
  const locale = await getLocale();
  const c = await getTranslations("common");
  const h = await getTranslations("home");
  const top = rows.slice(0, 3);
  if (top.length === 0) return null;
  const leaderPoints = top[0].points;

  return (
    <ol className="grid gap-3 sm:grid-cols-3 sm:items-end sm:gap-4">
      {top.map((r, i) => {
        const leader = i === 0;
        const order = top.length === 3 ? (i === 0 ? "sm:order-2" : i === 1 ? "sm:order-1" : "sm:order-3") : "";
        return (
          <li key={r.team.id} className={`rise min-w-0 ${order}`} style={{ animationDelay: `${i * 90}ms` }}>
            <Link
              href={`/teams/${r.team.id}`}
              className={`group relative flex min-w-0 flex-col overflow-hidden rounded-3xl p-5 transition-transform hover:-translate-y-1 sm:p-6 ${
                leader ? "bg-night text-white sm:min-h-[22rem]" : "border border-ink/10 bg-surface sm:min-h-[18rem]"
              }`}
            >
              {/* Огромная контурная цифра места — фоном в углу */}
              <span
                aria-hidden="true"
                className="numeral-outline display pointer-events-none absolute -right-2 -top-6 text-[9rem] sm:text-[11rem]"
                style={{ color: leader ? "rgba(255,194,26,0.3)" : "rgba(13,27,42,0.12)" }}
              >
                {r.rank}
              </span>

              <span className="relative flex items-center gap-2">
                <span className="inline-flex h-7 items-center rounded-full px-3 text-sm font-extrabold text-ink" style={{ background: MEDAL[i] }}>
                  #{r.rank}
                </span>
                {leader && <span className="text-sm font-semibold uppercase tracking-wider text-accent">{h("leader")}</span>}
              </span>

              <span className="relative mt-5 flex items-center gap-3">
                <TeamMark name={r.team.name} logoUrl={r.team.logoUrl} size={leader ? 56 : 48} />
                <span className="min-w-0">
                  <span className="block truncate text-xl font-extrabold tracking-tight group-hover:underline">{r.team.name}</span>
                  <span className={`block truncate text-sm ${leader ? "text-white/70" : "text-muted"}`}>
                    {locale === "ru" ? r.team.districtRu : r.team.districtKy}
                  </span>
                </span>
              </span>

              <span className="relative mt-auto pt-8">
                <span className={`tnum display block ${leader ? "text-7xl text-accent sm:text-8xl" : "text-6xl"}`}>
                  {formatNumber(r.points, locale)}
                </span>
                <span className={`mt-1 block text-sm font-semibold uppercase tracking-wider ${leader ? "text-white/70" : "text-muted"}`}>
                  {leader ? c("pts") : h("gap", { count: leaderPoints - r.points })}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
