import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireCabinet } from "@/lib/queries/cabinet";

const STATUSES = ["PENDING", "NEEDS_REVISION", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const;
type Status = (typeof STATUSES)[number];

export default async function ReportsPage({ searchParams }: PageProps<"/[locale]/cabinet/reports">) {
  const ctx = await requireCabinet();
  const sp = await searchParams;
  const raw = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = STATUSES.includes(raw as Status) ? (raw as Status) : null;
  const [t, e, locale, subs] = await Promise.all([
    getTranslations("cabinet.reports"),
    getTranslations("enums"),
    getLocale(),
    db.submission.findMany({
      where: { teamId: ctx.team.id, ...(status ? { status } : {}) },
      orderBy: { submittedAt: "desc" },
      include: {
        task: { select: { titleKy: true, titleRu: true } },
        author: { select: { name: true } },
        _count: { select: { files: true } },
      },
    }),
  ]);
  return (
    <div>
      <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
      <nav className="mt-6 flex gap-2 overflow-x-auto pb-1" aria-label={t("title")}>
        <Link href="/cabinet/reports" className={`shrink-0 ${!status ? "btn-primary" : "btn-ghost"}`}>{t("filterAll")}</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={{ pathname: "/cabinet/reports", query: { status: s } }} className={`shrink-0 ${status === s ? "btn-primary" : "btn-ghost"}`}>
            {e(`submissionStatus.${s}`)}
          </Link>
        ))}
      </nav>
      {subs.length === 0 ? (
        <p className="panel mt-6 p-10 text-center text-muted">{t("none")}</p>
      ) : (
        <ul className="panel mt-6 divide-y divide-ink/5 overflow-hidden">
          {subs.map((s) => (
            <li key={s.id} className="px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link href={`/cabinet/reports/${s.id}`} className="text-lg font-bold tracking-tight hover:underline">{loc(s.task, "title", locale)}</Link>
                <span className="flex items-center gap-3">
                  {s.awardedPoints ? <span className="tnum display text-3xl">+{s.awardedPoints}</span> : null}
                  <StatusBadge status={s.status} />
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {formatDate(s.submittedAt, locale, { day: "numeric", month: "long" })} · {t("author")}: {s.author.name} · {t("photos", { count: s._count.files })}
              </p>
              {s.reviewComment && (
                <p className="mt-3 rounded-2xl bg-paper p-3">
                  <span className="text-sm font-semibold text-muted">{t("comment")}: </span>
                  {s.reviewComment}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
