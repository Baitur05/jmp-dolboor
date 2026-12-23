import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import { MountainContour } from "@/components/brand/Motifs";
import { LiveControls } from "@/components/live/LiveControls";
import { LivePager } from "@/components/live/LivePager";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatDate, formatNumber } from "@/lib/i18n-helpers";
import { getHomeStats, getPublicFeed } from "@/lib/queries/public";
import { getActiveSeason, getPublicRating } from "@/lib/queries/rating";

/**
 * Экран для проектора: публичный рейтинг (с учётом заморозки, правило 7),
 * последние принятые работы, счётчики. Обновляется каждые 30 с без перезагрузки.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/live">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "live" });
  return { title: t("title") };
}

const MEDAL = ["var(--jmp-gold)", "var(--jmp-silver)", "var(--jmp-bronze)"];
const PER_PAGE = 12;

export default async function LivePage({ params }: PageProps<"/[locale]/live">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, h, c, season, rating, feed, stats] = await Promise.all([
    getTranslations("live"),
    getTranslations("home"),
    getTranslations("common"),
    getActiveSeason(),
    getPublicRating(null),
    getPublicFeed(null, 5),
    getHomeStats(),
  ]);
  const rows = rating.rows;
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const district = (r: (typeof rows)[number]) => (locale === "ru" ? r.team.districtRu : r.team.districtKy);
  const host = new URL(process.env.APP_URL ?? "http://localhost:3000").host;

  return (
    <main className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-night text-white">
      <MountainContour className="pointer-events-none absolute inset-x-0 bottom-0 h-48 w-full text-white/[0.06]" />

      <header className="relative flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-[3vw] py-4">
        <div className="flex items-center gap-5 [&_.text-muted]:text-white/60">
          <Logo onDark />
          <span aria-hidden="true" className="hidden h-10 w-px bg-white/15 md:block" />
          <div className="hidden md:block">
            <h1 className="text-xl font-extrabold">{t("title")}</h1>
            {season && <p className="text-white/70">{h("season", { name: season.name })}</p>}
          </div>
        </div>
        <LiveControls locale={locale} updatedAt={new Date().toISOString()} />
      </header>

      {rows.length === 0 ? (
        <p className="display relative flex flex-1 items-center justify-center p-10 text-center text-5xl">{t("empty")}</p>
      ) : (
        <div className="relative grid flex-1 grid-cols-1 gap-[2vw] px-[3vw] py-[2vw] xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
          <section aria-label={t("title")} className="min-w-0">
            {rating.frozenFrom && (
              <p className="mb-4 inline-flex rounded-full bg-accent px-4 py-1 font-bold text-accent-ink">
                {t("frozen", { date: formatDate(rating.frozenFrom, locale, { day: "numeric", month: "long" }) })}
              </p>
            )}

            <ol className="grid grid-cols-1 gap-[1.5vw] md:grid-cols-3">
              {top.map((r, i) => (
                <li
                  key={r.team.id}
                  className={`relative flex min-w-0 flex-col overflow-hidden rounded-3xl p-[clamp(1rem,1.6vw,2rem)] ${
                    i === 0 ? "bg-accent text-accent-ink" : "bg-white/[0.07]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="numeral-outline display pointer-events-none absolute -right-2 -top-[2vw] text-[clamp(7rem,12vw,14rem)]"
                    style={{ color: i === 0 ? "rgba(13,27,42,.18)" : "rgba(255,255,255,.12)" }}
                  >
                    {r.rank}
                  </span>
                  <span className="relative inline-flex h-8 w-fit items-center rounded-full px-3 font-extrabold text-ink" style={{ background: MEDAL[i] }}>
                    #{r.rank}
                  </span>
                  <span className="relative mt-[1.5vw] flex min-w-0 items-center gap-3">
                    <TeamMark name={r.team.name} logoUrl={r.team.logoUrl} size={56} />
                    <span className="min-w-0">
                      <span className="block truncate text-[clamp(1.25rem,1.8vw,2.25rem)] font-extrabold leading-tight">{r.team.name}</span>
                      <span className={`block truncate ${i === 0 ? "text-accent-ink/75" : "text-white/70"}`}>{district(r)}</span>
                    </span>
                  </span>
                  <span className="tnum display relative mt-auto pt-[2vw] text-[clamp(3.5rem,6vw,7.5rem)] leading-none">
                    {formatNumber(r.points, locale)}
                  </span>
                  <span className={`relative text-sm font-semibold uppercase tracking-wider ${i === 0 ? "text-accent-ink/75" : "text-white/70"}`}>
                    {c("pts")}
                  </span>
                </li>
              ))}
            </ol>

            {rest.length > 0 && (
              <div className="mt-[2vw]">
                <LivePager perPage={PER_PAGE}>
                  {rest.map((r) => (
                    <li key={r.team.id} className="flex min-w-0 items-center gap-4 border-b border-white/10 py-[clamp(0.5rem,0.9vw,1rem)]">
                      <span className="tnum w-[2.5ch] shrink-0 text-right text-[clamp(1.25rem,1.8vw,2.25rem)] font-extrabold text-white/60">{r.rank}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[clamp(1.125rem,1.5vw,1.875rem)] font-bold leading-tight">{r.team.name}</span>
                        <span className="block truncate text-white/60">{district(r)}</span>
                      </span>
                      {r.change !== null && r.change !== 0 && (
                        <span className={`tnum shrink-0 font-bold ${r.change > 0 ? "text-[#5fd49a]" : "text-[#ff8a80]"}`}>
                          <span aria-hidden="true">{r.change > 0 ? "↑" : "↓"}</span>
                          {Math.abs(r.change)}
                          <span className="sr-only">{r.change > 0 ? t("up") : t("down")}</span>
                        </span>
                      )}
                      <span className="tnum shrink-0 text-[clamp(1.25rem,1.8vw,2.25rem)] font-extrabold">{formatNumber(r.points, locale)}</span>
                    </li>
                  ))}
                </LivePager>
              </div>
            )}
          </section>

          <aside className="flex min-w-0 flex-col gap-[2vw]">
            <dl className="grid grid-cols-3 gap-3 xl:grid-cols-1 2xl:grid-cols-3">
              {[
                [stats.teams, h("statTeams")],
                [stats.completed, h("statCompleted")],
                [stats.points, h("statPoints")],
              ].map(([value, label]) => (
                <div key={String(label)} className="min-w-0 rounded-2xl bg-white/[0.07] p-3 sm:p-4">
                  <dd className="tnum display text-[clamp(2rem,2.6vw,3.25rem)] leading-none text-accent">{formatNumber(Number(value), locale)}</dd>
                  <dt className="mt-2 hyphens-auto text-sm leading-tight text-white/70 [overflow-wrap:anywhere]">{label}</dt>
                </div>
              ))}
            </dl>

            {feed.items.length > 0 && (
              <section aria-labelledby="live-recent">
                <h2 id="live-recent" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white/70">
                  <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-accent" />
                  {t("recent")}
                </h2>
                <ul className="mt-3 grid gap-3">
                  {feed.items.map((f) => (
                    <li key={f.id} className="flex gap-3 border-l-4 pl-3" style={{ borderColor: f.task.categoryColor }}>
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-bold">{f.team.name}</span>
                        <span className="line-clamp-2 text-white/75">{locale === "ru" ? f.task.titleRu : f.task.titleKy}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="mt-auto text-white/70">
              {t("site")} <span className="font-bold text-white">{host}</span>
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
