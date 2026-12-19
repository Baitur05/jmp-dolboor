import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HornOrnament, MountainContour, MountainLine } from "@/components/brand/Motifs";
import { FeedList } from "@/components/feed/FeedList";
import { Ticker } from "@/components/feed/Ticker";
import { Podium } from "@/components/rating/Podium";
import { RatingTable } from "@/components/rating/RatingTable";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { daysLeft, seasonProgress } from "@/lib/domain/tasks";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import {
  getCategoriesWithCounts,
  getDistrictRating,
  getHomeStats,
  getNewsList,
  getPage,
  getPublicFeed,
} from "@/lib/queries/public";
import { getActiveSeason, getPublicRating } from "@/lib/queries/rating";

export const revalidate = 3600;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, c, season, stats, rating, districts, categories, feed, ticker, news, about] = await Promise.all([
    getTranslations("home"),
    getTranslations("common"),
    getActiveSeason(),
    getHomeStats(),
    getPublicRating(null),
    getDistrictRating(),
    getCategoriesWithCounts(),
    getPublicFeed(null, 6),
    getPublicFeed(null, 12),
    getNewsList(3),
    getPage("about"),
  ]);

  return (
    <>
      <Hero season={season} stats={stats} />
      <Ticker items={ticker.items} locale={locale} label={t("ticker")} />

      <div className="container-page">
        {/* 01 — Рейтинг: визуальный центр страницы */}
        <section className="pt-16 sm:pt-24" aria-labelledby="rating">
          <SectionHeading id="rating" index="01" title={t("ratingTitle")} href="/rating" linkLabel={t("fullRating")} />
          {rating.frozenFrom && (
            <p className="mb-6 rounded-2xl border border-warning/30 bg-warning/5 p-4 text-warning">
              {t("ratingFrozen", { date: formatDate(rating.frozenFrom, locale, { day: "numeric", month: "long", year: "numeric" }) })}
            </p>
          )}
          <Podium rows={rating.rows} />
          {rating.rows.length > 3 && (
            <div className="mt-4">
              <RatingTable rows={rating.rows.slice(3, 10)} leaderPoints={rating.rows[0]?.points} />
            </div>
          )}
        </section>

        {/* 02 — Категории */}
        <section className="pt-20 sm:pt-28" aria-labelledby="categories">
          <SectionHeading id="categories" index="02" title={t("categoriesTitle")} lead={t("categoriesLead")} href="/tasks" linkLabel={t("ctaTasks")} />
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {categories.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={{ pathname: "/tasks", query: { category: cat.id } }}
                  className="group relative flex min-h-40 flex-col justify-between overflow-hidden rounded-3xl p-4 text-white transition-transform hover:-translate-y-1 sm:min-h-48 sm:p-6"
                  style={{ background: cat.color }}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                      <CategoryIcon icon={cat.icon} className="h-6 w-6" />
                    </span>
                    <span className="tnum display text-5xl sm:text-6xl">{cat.active}</span>
                  </span>
                  <span>
                    <span className="block hyphens-auto text-lg font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-xl">{loc(cat, "name", locale)}</span>
                    <span className="mt-1 block text-sm text-white">{t("activeTasks", { count: cat.active })}</span>
                  </span>
                  <span aria-hidden="true" className="absolute bottom-4 right-5 text-2xl opacity-0 transition-opacity group-hover:opacity-100">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* 03 — Районы */}
        <section className="pt-20 sm:pt-28" aria-labelledby="districts">
          <SectionHeading id="districts" index="03" title={t("districtsTitle")} lead={t("districtsLead")} />
          <DistrictBars rows={districts} locale={locale} />
        </section>

        {/* 04 — Лента */}
        {feed.items.length > 0 && (
          <section className="pt-20 sm:pt-28" aria-labelledby="feed">
            <SectionHeading id="feed" index="04" title={t("feedTitle")} />
            <FeedList initial={feed.items} next={feed.next} />
          </section>
        )}

        {/* 05 — Новости и о нас */}
        <div className="grid gap-6 pt-20 sm:pt-28 lg:grid-cols-[1.6fr_1fr]">
          <section aria-labelledby="news">
            <SectionHeading id="news" index="05" title={t("newsTitle")} href="/news" linkLabel={c("showAll")} />
            <ul className="divide-y divide-ink/10 border-y border-ink/10">
              {news.map((n) => (
                <li key={n.id}>
                  <Link href={`/news/${n.id}`} className="group grid gap-2 py-6 sm:grid-cols-[7rem_1fr] sm:gap-6">
                    <time dateTime={n.publishedAt} className="tnum text-sm font-bold uppercase tracking-wider text-muted">
                      {formatDate(n.publishedAt, locale, { day: "numeric", month: "short" })}
                    </time>
                    <span>
                      <span className="block text-2xl font-extrabold leading-tight tracking-tight group-hover:underline">{loc(n, "title", locale)}</span>
                      <span className="mt-2 line-clamp-2 block text-muted">{loc(n, "body", locale)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="about" className="relative overflow-hidden rounded-3xl bg-forest p-6 text-white sm:p-8 lg:mt-24">
            <HornOrnament className="h-8 w-20 text-accent" />
            <h2 id="about" className="display mt-6 text-4xl">{t("aboutTitle")}</h2>
            <p className="mt-4 line-clamp-[8] whitespace-pre-line text-white/90">{about ? loc(about, "body", locale) : ""}</p>
            <Link href="/about" className="btn-accent mt-6">
              {t("aboutMore")} <span aria-hidden="true">→</span>
            </Link>
            <MountainContour className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full text-white/15" />
          </section>
        </div>
      </div>
    </>
  );
}

async function Hero({
  season,
  stats,
}: {
  season: Awaited<ReturnType<typeof getActiveSeason>>;
  stats: { teams: number; completed: number; points: number };
}) {
  const t = await getTranslations("home");
  const locale = await getLocale();
  const left = season ? daysLeft(new Date(season.endsAt)) : null;
  const percent = season ? seasonProgress(new Date(season.startsAt), new Date(season.endsAt)) : 0;
  const items = [
    { value: stats.teams, label: t("statTeams") },
    { value: stats.completed, label: t("statCompleted") },
    { value: stats.points, label: t("statPoints") },
  ];

  return (
    <section className="relative overflow-hidden bg-night pb-20 text-white sm:pb-28">
      <MountainContour className="pointer-events-none absolute inset-x-0 bottom-10 h-40 w-full text-white/10 sm:h-56" />
      <div className="container-page relative grid gap-10 pt-10 sm:pt-16 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-16">
        <div className="rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-sm font-semibold text-white/85">
            <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-accent" />
            {t("kicker")}
          </p>
          <h1 className="display mt-6 text-[2.6rem] sm:text-6xl lg:text-7xl">
            {t.rich("heroTitle", { hl: (chunks) => <span className="text-accent">{chunks}</span> })}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/80 sm:text-xl">{t("heroLead")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/rating" className="btn-accent min-h-12 px-6 text-lg">
              {t("ctaRating")} <span aria-hidden="true">→</span>
            </Link>
            <Link href="/tasks" className="btn min-h-12 border border-white/25 px-6 text-lg text-white hover:bg-white/10">
              {t("ctaTasks")}
            </Link>
          </div>
        </div>

        <div className="rise rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm sm:p-8" style={{ animationDelay: "120ms" }}>
          {season ? (
            <>
              <p className="text-sm font-semibold uppercase tracking-wider text-white/70">{t("season", { name: season.name })}</p>
              <p className="mt-3 flex items-end gap-3">
                <span className="tnum display text-8xl text-accent sm:text-9xl">{left}</span>
                <span className="pb-3 text-lg font-semibold text-white/80">{t("daysShort")}</span>
              </p>
              <div className="mt-5">
                <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t("seasonProgress", { percent })}>
                  <div className="grow-x h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-2 text-sm text-white/70">{t("seasonProgress", { percent })}</p>
              </div>
            </>
          ) : (
            <p>{t("noSeason")}</p>
          )}
          <dl className="mt-8 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-6">
            {items.map((i) => (
              <div key={i.label} className="flex min-w-0 flex-col-reverse px-3 first:pl-0 last:pr-0">
                <dt className="mt-1 hyphens-auto text-sm leading-tight text-white/70 [overflow-wrap:anywhere]">{i.label}</dt>
                <dd className="tnum display text-3xl sm:text-4xl">{formatNumber(i.value, locale)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <MountainLine className="absolute inset-x-0 bottom-0 h-12 w-full text-paper" />
    </section>
  );
}

async function DistrictBars({ rows, locale }: { rows: Awaited<ReturnType<typeof getDistrictRating>>; locale: string }) {
  const t = await getTranslations("home");
  const max = Math.max(1, ...rows.map((r) => r.points));
  return (
    <ol className="grid gap-x-10 gap-y-6 md:grid-cols-2">
      {rows.map((r, i) => (
        <li key={r.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4">
          <span className={`tnum display text-3xl ${i === 0 ? "text-forest" : "text-muted"}`}>{i + 1}</span>
          <span>
            <span className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-lg font-bold">{loc(r, "name", locale)}</span>
              <span className="text-sm text-muted">{t("districtTeams", { count: r.teams })}</span>
            </span>
            <span className="mt-2 block h-3 overflow-hidden rounded-full bg-ink/5" aria-hidden="true">
              <span
                className={`grow-x block h-full rounded-full ${i === 0 ? "bg-forest" : "bg-blue"}`}
                style={{ width: `${(r.points / max) * 100}%`, animationDelay: `${i * 70}ms` }}
              />
            </span>
          </span>
          <span className="tnum display w-16 text-right text-3xl">{formatNumber(r.points, locale)}</span>
        </li>
      ))}
    </ol>
  );
}
