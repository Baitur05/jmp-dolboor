import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import { LiveControls } from "@/components/live/LiveControls";
import { LivePager } from "@/components/live/LivePager";
import { FormGuide } from "@/components/rating/FormGuide";
import { RankChange } from "@/components/rating/RankChange";
import { SeasonProgress } from "@/components/season/SeasonProgress";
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

/** Команд на странице: столько помещается на проекторе без прокрутки, остальные листаются сами. */
const PER_PAGE = 7;

export default async function LivePage({ params }: PageProps<"/[locale]/live">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, h, season, rating, feed, stats] = await Promise.all([
    getTranslations("live"),
    getTranslations("home"),
    getActiveSeason(),
    getPublicRating(),
    getPublicFeed(null, 5),
    getHomeStats(),
  ]);
  const rows = rating.rows;
  const max = Math.max(1, ...rows.map((r) => r.points));
  // Колонка со стрелками есть, только если за неделю кто-то сменил место
  const moved = rows.some((r) => r.change);
  const district = (r: (typeof rows)[number]) => (locale === "ru" ? r.team.districtRu : r.team.districtKy);
  const host = new URL(process.env.APP_URL ?? "http://localhost:3000").host;

  return (
    <main className="relative isolate flex min-h-dvh flex-1 flex-col overflow-hidden bg-night text-white">
      {/* Тот же рисунок, что на первом экране главной: горы внизу, верх растворяется в ночном небе */}
      <picture className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[46%] mask-t-from-70%">
        <source type="image/avif" srcSet="/art/hero-dawn-wide.avif" />
        <img src="/art/hero-dawn-wide.webp" alt="" width={2560} height={800} className="h-full w-full object-cover object-[50%_30%]" />
      </picture>

      <header className="flex flex-wrap items-center justify-between gap-4 px-[3vw] lg:flex-nowrap pt-[clamp(1rem,1.6vw,2rem)]">
        <div className="flex items-center gap-5 [&_.text-muted]:text-white/70">
          <Logo onDark />
          <span aria-hidden="true" className="hidden h-10 w-px bg-white/20 md:block" />
          <div className="hidden min-w-0 md:block">
            <h1 className="display text-[clamp(1.375rem,2.2vw,2.75rem)]">{t("title")}</h1>
            <p className="mt-1 text-white/80">
              {t("site")} <span className="font-bold text-white">{host}</span>
            </p>
          </div>
        </div>
        <LiveControls locale={locale} updatedAt={new Date().toISOString()} />
      </header>

      {rows.length === 0 ? (
        <p className="display flex flex-1 items-center justify-center p-10 text-center text-5xl">{t("empty")}</p>
      ) : (
        <div className="grid flex-1 grid-cols-1 content-start gap-[clamp(1rem,1.5vw,2rem)] px-[3vw] py-[clamp(1rem,1.6vw,2rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
          <section aria-label={t("title")} className="min-w-0">
            {rating.frozenFrom && (
              <p className="mb-4 inline-flex rounded-full bg-accent px-4 py-1 font-bold text-accent-ink">
                {t("frozen", { date: formatDate(rating.frozenFrom, locale, { day: "numeric", month: "long" }) })}
              </p>
            )}

            <div className="overflow-hidden rounded-3xl bg-surface px-[clamp(1rem,1.8vw,2.25rem)] text-ink">
              <LivePager perPage={PER_PAGE}>
                {rows.map((r) => (
                  <li
                    key={r.team.id}
                    data-points={r.points}
                    className="flex min-w-0 items-center gap-[clamp(0.75rem,1.4vw,1.75rem)] border-b border-ink/10 py-[clamp(0.375rem,1.6vh,1.25rem)] last:border-b-0"
                  >
                    <span className="tnum display w-[1.6ch] shrink-0 text-[clamp(1.5rem,2.4vw,3rem)] text-muted">{r.rank}</span>
                    <TeamMark name={r.team.name} logoUrl={r.team.logoUrl} size={56} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[clamp(1.125rem,1.6vw,2rem)] font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">{r.team.name}</span>
                      <span className="block truncate text-[clamp(1rem,1vw,1.25rem)] text-muted">{district(r)}</span>
                      <span className={`mt-2 block h-2 overflow-hidden rounded-full bg-ink/5 ${rows.length >= PER_PAGE ? "[@media(max-height:850px)]:hidden" : ""}`} aria-hidden="true">
                        <span className="grow-x block h-full rounded-full bg-forest" style={{ width: `${(r.points / max) * 100}%` }} />
                      </span>
                    </span>
                    {r.form && <FormGuide form={r.form} className="hidden w-[10.25rem] shrink-0 md:max-lg:block xl:block" />}
                    {moved && <span className="hidden w-12 shrink-0 text-right sm:block">{r.change ? <RankChange change={r.change} /> : null}</span>}
                    <span className="tnum display min-w-[2.2ch] shrink-0 text-right text-[clamp(1.75rem,3vw,4rem)]">{formatNumber(r.points, locale)}</span>
                  </li>
                ))}
              </LivePager>
            </div>
          </section>

          <aside className="grid min-w-0 content-start gap-[clamp(1rem,1.5vw,2rem)] text-ink md:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-3xl bg-surface p-6 lg:[@media(max-height:850px)]:p-5">
              {season && <SeasonProgress season={season} />}
              <dl className="mt-5 grid gap-2 border-t border-line pt-5">
                {[
                  { value: stats.teams, label: h("statTeams") },
                  { value: stats.completed, label: h("statCompleted") },
                  { value: stats.points, label: h("statPoints") },
                ].map((i) => (
                  <div key={i.label} className="flex items-baseline justify-between gap-4">
                    <dt className="text-lg leading-tight text-muted">{i.label}</dt>
                    <dd className="tnum display text-3xl">{formatNumber(i.value, locale)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {feed.items.length > 0 && (
              <section aria-labelledby="live-recent" className="rounded-3xl bg-surface p-6 lg:[@media(max-height:850px)]:p-5">
                <h2 id="live-recent" className="text-xl font-extrabold leading-tight tracking-tight">{h("feedTitle")}</h2>
                <ul className="mt-4 grid gap-3.5">
                  {feed.items.map((f) => (
                    <li key={f.id} className="flex items-center gap-3 lg:[@media(max-height:850px)]:nth-[n+4]:hidden">
                      <TeamMark name={f.team.name} logoUrl={f.team.logoUrl} size={44} />
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-bold leading-tight">{f.team.name}</span>
                        <span className="line-clamp-2 leading-snug text-muted">{locale === "ru" ? f.task.titleRu : f.task.titleKy}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
