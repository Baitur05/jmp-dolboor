import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireCabinet } from "@/lib/queries/cabinet";

export default async function CompletedPage() {
  const ctx = await requireCabinet();
  const [t, locale, subs] = await Promise.all([
    getTranslations("cabinet.completed"),
    getLocale(),
    db.submission.findMany({
      where: { teamId: ctx.team.id, status: "ACCEPTED" },
      orderBy: { reviewedAt: "desc" },
      include: { task: { select: { titleKy: true, titleRu: true, category: { select: { color: true, nameKy: true, nameRu: true } } } } },
    }),
  ]);
  return (
    <div>
      <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
      {subs.length === 0 ? (
        <p className="panel mt-6 p-10 text-center text-muted">{t("none")}</p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {subs.map((s) => (
            <li key={s.id} className="panel flex items-center justify-between gap-4 p-5">
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: s.task.category.color }} />
                <span>
                  <Link href={`/cabinet/reports/${s.id}`} className="font-semibold hover:underline">{loc(s.task, "title", locale)}</Link>
                  <span className="block text-sm text-muted">
                    {loc(s.task.category, "name", locale)}
                    {s.reviewedAt ? ` · ${formatDate(s.reviewedAt, locale)}` : ""}
                  </span>
                </span>
              </span>
              <span className="tnum display text-4xl text-forest">+{s.awardedPoints}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
