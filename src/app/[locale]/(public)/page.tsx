import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HornOrnament, MountainContour } from "@/components/brand/Motifs";
import { BookScene } from "@/components/home/BookScene";
import { HeroWaves } from "@/components/home/HeroWaves";
import { FeedList } from "@/components/feed/FeedList";
import { Ticker } from "@/components/feed/Ticker";
import { RatingBoard } from "@/components/rating/RatingBoard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { RATING_PREVIEW } from "@/lib/domain/standings";
import { isTaskOpen } from "@/lib/domain/tasks";
import { formatDate, formatNumber, loc } from "@/lib/i18n-helpers";
import {
  getCategoriesWithCounts,
  getDistrictRating,
  getNewsList,
  getPage,
  getPublicFeed,
  getPublicTasks,
} from "@/lib/queries/public";
import { getActiveSeason, getPublicRating, getSeasonOptions } from "@/lib/queries/rating";

export const revalidate = 3600;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, c, season, seasons, districts, categories, tasks, feed, ticker, news, about] = await Promise.all([
    getTranslations("home"),
    getTranslations("common"),
    getActiveSeason(),
    getSeasonOptions(),
    getDistrictRating(),
    getCategoriesWithCounts(),
    getPublicTasks(),
    getPublicFeed(null, 6),
    getPublicFeed(null, 12),
    getNewsList(3),
    getPage("about"),
  ]);
  // Текущий сезон, а между сезонами — последний завершённый
  const ratingSeason = seasons.find((s) => s.active) ?? seasons[0];
  const rating = await getPublicRating(ratingSeason?.id);

  return (
    <>
      <Hero hasSeason={season !== null} />
      <SeasonContents categories={categories} tasks={tasks} locale={locale} />
      <Ticker items={ticker.items} locale={locale} label={t("ticker")} />

      <div className="container-page">
        {/* 01 — Рейтинг: визуальный центр страницы */}
        <section className="pt-16 sm:pt-24" aria-labelledby="rating">
          <RatingBoard
            seasons={seasons}
            initial={ratingSeason?.id ?? ""}
            rows={rating.rows.slice(0, RATING_PREVIEW)}
            total={rating.rows.length}
            frozenNote={
              rating.frozenFrom &&
              t("ratingFrozen", { date: formatDate(rating.frozenFrom, locale, { day: "numeric", month: "long", year: "numeric" }) })
            }
          />
        </section>

        {/* 02 — Районы */}
        <section className="pt-20 sm:pt-28" aria-labelledby="districts">
          <SectionHeading id="districts" index="02" title={t("districtsTitle")} lead={t("districtsLead")} />
          <DistrictBars rows={districts} locale={locale} />
        </section>

        {/* 03 — Лента */}
        {feed.items.length > 0 && (
          <section className="pt-20 sm:pt-28" aria-labelledby="feed">
            <SectionHeading id="feed" index="03" title={t("feedTitle")} />
            <FeedList initial={feed.items} next={feed.next} />
          </section>
        )}

        {/* 04 — Новости и о нас */}
        <div className="grid gap-6 pt-20 sm:pt-28 lg:grid-cols-[1.6fr_1fr]">
          <section aria-labelledby="news">
            <SectionHeading id="news" index="04" title={t("newsTitle")} href="/news" linkLabel={c("showAll")} />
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

async function Hero({ hasSeason }: { hasSeason: boolean }) {
  const t = await getTranslations("home");
  return (
    <section className="relative z-10 overflow-x-clip bg-linear-to-b from-sky to-[#d9ebf8] pb-[clamp(3rem,6vw,6rem)]">
      <HeroWaves />
      <div className="container-page relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
        <div className="rise relative z-10 pt-10 sm:pt-14 lg:pt-6">
          <h1 className="display text-[2.6rem] sm:text-6xl xl:text-7xl">{t("heroTitle")}</h1>
          <p className="mt-5 max-w-md text-balance text-lg text-ink/90 sm:text-xl">{hasSeason ? t("heroLead") : t("noSeason")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/tasks" className="btn-accent min-h-12 px-6 text-lg">
              {t("ctaPick")}
            </Link>
            <Link href="/#rating" className="btn min-h-12 bg-surface px-6 text-lg hover:bg-paper">
              {t("ctaRating")}
            </Link>
          </div>
        </div>
        <BookScene label={t("heroAlt")} className="-ml-[4%] w-[106%] sm:mx-auto sm:w-[86%] lg:-mt-4 lg:-ml-[4%] lg:w-[108%] xl:w-[121%]" />
      </div>
    </section>
  );
}

/** Категории как оглавление книги: в каждой строке ближайшее открытое задание и баллы за него. */
async function SeasonContents({
  categories,
  tasks,
  locale,
}: {
  categories: Awaited<ReturnType<typeof getCategoriesWithCounts>>;
  tasks: Awaited<ReturnType<typeof getPublicTasks>>;
  locale: string;
}) {
  const t = await getTranslations("home");
  const open = tasks.filter((task) => isTaskOpen(task));
  return (
    <section aria-labelledby="categories" className="relative bg-surface pt-4 pb-10 sm:pb-14">
      <div className="container-page">
        <h2 id="categories" className="display scroll-mt-28 text-3xl sm:text-4xl">{t("contentsTitle")}</h2>
        <ul className="mt-5 grid gap-x-12 lg:grid-cols-2">
          {categories.map((cat) => {
            const next = open.find((task) => task.category.id === cat.id);
            return (
              <li key={cat.id} className="border-t border-line">
                <Link href={{ pathname: "/tasks", query: { category: cat.id } }} className="group flex h-full items-center gap-4 py-3.5">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: cat.color }}>
                    <CategoryIcon icon={cat.icon} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span data-testid="category-name" className="block text-xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] group-hover:underline">{loc(cat, "name", locale)}</span>
                    <span data-testid="category-task" className="mt-0.5 block leading-snug text-muted [overflow-wrap:anywhere]">{next ? loc(next, "title", locale) : t("noOpenTasks")}</span>
                  </span>
                  {next && (
                    <span className="tnum display shrink-0 text-2xl">
                      +{formatNumber(next.points, locale)}
                      <span className="sr-only"> {t("pointsWord", { count: next.points })}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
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
