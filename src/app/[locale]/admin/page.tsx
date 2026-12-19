import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatNumber } from "@/lib/i18n-helpers";
import { getQueueCounts, requireStaffPage } from "@/lib/queries/admin";
import { getLiveRating } from "@/lib/queries/rating";

export default async function AdminOverview({ searchParams }: PageProps<"/[locale]/admin">) {
  const actor = await requireStaffPage();
  const sp = await searchParams;
  const [t, locale, counts, rating] = await Promise.all([getTranslations("admin"), getLocale(), getQueueCounts(actor), getLiveRating()]);
  const tiles = [
    { href: "/admin/review", label: t("queue.pending"), value: counts.pending, tone: "bg-blue text-white" },
    { href: "/admin/review?filter=appeals", label: t("queue.appeals"), value: counts.appeals, tone: counts.appeals ? "bg-accent text-accent-ink" : "panel" },
    { href: "/admin/review?filter=revision", label: t("queue.revision"), value: counts.revision, tone: "panel" },
  ];
  return (
    <div className="grid grid-cols-1 gap-10">
      {sp.denied && <p className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-danger">{t("errors.FORBIDDEN")}</p>}
      <section className="grid gap-3 sm:grid-cols-3 lg:gap-4">
        {tiles.map((tile, i) => (
          <Link key={tile.href} href={tile.href} className={`rise flex min-h-36 flex-col justify-between rounded-3xl p-6 transition-transform hover:-translate-y-0.5 ${tile.tone}`} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="font-semibold">{tile.label}</span>
            <span className="tnum display text-6xl">{tile.value}</span>
          </Link>
        ))}
      </section>
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h1 className="display text-3xl sm:text-4xl">{t("overview.live")}</h1>
          {actor.role === "ADMIN" && <Link href="/admin/points" className="link font-semibold">{t("nav.points")} →</Link>}
        </div>
        <ol className="panel divide-y divide-ink/5 overflow-hidden">
          {rating.map((r) => (
            <li key={r.team.id} className="flex items-center gap-4 px-5 py-3 sm:px-6">
              <span className="tnum w-8 text-xl font-extrabold text-muted">{r.rank}</span>
              <TeamMark name={r.team.name} logoUrl={r.team.logoUrl} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.team.name}</span>
                <span className="block truncate text-sm text-muted">{locale === "ru" ? r.team.districtRu : r.team.districtKy}</span>
              </span>
              <span className="tnum text-2xl font-extrabold">{formatNumber(r.points, locale)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
