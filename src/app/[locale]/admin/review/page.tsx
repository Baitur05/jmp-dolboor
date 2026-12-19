import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { getQueueCounts, getReviewQueue, requireStaffPage, type QueueFilter } from "@/lib/queries/admin";

const FILTERS: QueueFilter[] = ["pending", "appeals", "revision", "done"];

export default async function ReviewQueuePage({ searchParams }: PageProps<"/[locale]/admin/review">) {
  const actor = await requireStaffPage();
  const sp = await searchParams;
  const filter = FILTERS.includes(sp.filter as QueueFilter) ? (sp.filter as QueueFilter) : "pending";
  const categoryId = typeof sp.category === "string" && sp.category ? sp.category : undefined;
  const districtId = typeof sp.district === "string" && sp.district ? sp.district : undefined;
  const [t, c, locale, items, counts, categories, districts] = await Promise.all([
    getTranslations("admin"),
    getTranslations("common"),
    getLocale(),
    getReviewQueue(actor, { filter, categoryId, districtId }),
    getQueueCounts(actor),
    db.category.findMany({ orderBy: { order: "asc" } }),
    db.district.findMany({ orderBy: { order: "asc" } }),
  ]);
  const countOf: Partial<Record<QueueFilter, number>> = { pending: counts.pending, appeals: counts.appeals, revision: counts.revision };
  return (
    <div>
      <h1 className="display text-4xl sm:text-5xl">{t("nav.review")}</h1>
      <nav className="mt-6 flex gap-2 overflow-x-auto pb-1" aria-label={t("nav.review")}>
        {FILTERS.map((f) => (
          <Link key={f} href={{ pathname: "/admin/review", query: { filter: f } }} className={`shrink-0 ${filter === f ? "btn-primary" : "btn-ghost"}`}>
            {t(`queue.${f}`)}
            {countOf[f] ? <span className="tnum ml-1 rounded-full bg-accent px-2 text-sm text-accent-ink">{countOf[f]}</span> : null}
          </Link>
        ))}
      </nav>
      <form method="get" className="panel mt-4 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:p-5">
        <input type="hidden" name="filter" value={filter} />
        <label className="grid grid-cols-1 gap-1">
          <span className="label">{t("fields.category")}</span>
          <select name="category" defaultValue={categoryId ?? ""} className="field">
            <option value="">{c("all")}</option>
            {categories.map((x) => <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>)}
          </select>
        </label>
        <label className="grid grid-cols-1 gap-1">
          <span className="label">{t("fields.district")}</span>
          <select name="district" defaultValue={districtId ?? ""} className="field">
            <option value="">{c("all")}</option>
            {districts.map((x) => <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary self-end">{t("filter")}</button>
      </form>

      {items.length === 0 ? (
        <p className="panel mt-6 p-10 text-center text-muted">{t("queue.empty")}</p>
      ) : (
        <ul className="panel mt-6 divide-y divide-ink/5 overflow-hidden">
          {items.map((s) => (
            <li key={s.id} className={s.overdue ? "bg-danger/[0.06]" : ""}>
              <Link href={`/admin/review/${s.id}`} className="group grid grid-cols-[auto_1fr] items-start gap-4 px-4 py-4 transition-colors hover:bg-paper/70 sm:grid-cols-[auto_1fr_auto] sm:px-6">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: s.task.category.color }}>
                  <CategoryIcon icon={s.task.category.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg font-bold leading-snug tracking-tight group-hover:underline">{loc(s.task, "title", locale)}</span>
                  <span className="block text-muted">
                    {s.team.name} · {loc(s.team.school.district, "name", locale)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted">{formatDate(s.submittedAt, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 font-semibold">{t("queue.photos", { count: s._count.files })}</span>
                    {s.overdue && <span className="rounded-full bg-danger px-2 py-0.5 font-bold text-white">{t("queue.overdue")}</span>}
                  </span>
                </span>
                <span className="col-span-2 flex items-center gap-3 sm:col-span-1 sm:flex-col sm:items-end">
                  <span className="tnum display text-3xl">{s.awardedPoints ?? s.task.points}</span>
                  <StatusBadge status={s.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
