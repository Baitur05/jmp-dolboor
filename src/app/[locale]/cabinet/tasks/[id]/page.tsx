import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SubmissionForm } from "@/components/reports/SubmissionForm";
import { TaskDetails } from "@/components/tasks/TaskDetails";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { db } from "@/lib/db";
import { closedReason, submissionAvailability, taskState } from "@/lib/domain/tasks";
import { formatDate } from "@/lib/i18n-helpers";
import { canSubmitReport } from "@/lib/permissions";
import { requireCabinet } from "@/lib/queries/cabinet";

export default async function CabinetTaskPage({ params }: PageProps<"/[locale]/cabinet/tasks/[id]">) {
  const { id } = await params;
  const ctx = await requireCabinet();
  const task = await db.task.findFirst({
    where: { id, status: { not: "DRAFT" } },
    include: { category: true, level: true, district: { select: { nameKy: true, nameRu: true } } },
  });
  if (!task) notFound();
  const [mine, completedBy, t, c, locale] = await Promise.all([
    db.submission.findMany({ where: { taskId: id, teamId: ctx.team.id }, orderBy: { submittedAt: "desc" } }),
    db.submission.groupBy({ by: ["teamId"], where: { taskId: id, status: "ACCEPTED" } }),
    getTranslations("cabinet.tasks"),
    getTranslations("common"),
    getLocale(),
  ]);
  const active = mine.filter((s) => ["PENDING", "NEEDS_REVISION", "ACCEPTED"].includes(s.status)).length;
  const availability = submissionAvailability(task, ctx.team, active);
  const canSubmit = canSubmitReport(ctx.actor, ctx.team);

  return (
    <div>
      <Link href={{ pathname: "/cabinet/tasks", query: { state: taskState(task) } }} className="link py-3">← {c("back")}</Link>
      <div className="mt-4">
        <TaskDetails
          task={{ ...task, startsAt: task.startsAt.toISOString(), endsAt: task.endsAt?.toISOString() ?? null, completedBy: completedBy.length }}
        >
          {mine.length > 0 && (
            <section className="mt-8">
              <h2 className="text-2xl font-extrabold tracking-tight">{t("yourReports")}</h2>
              <ul className="panel mt-4 divide-y divide-ink/5 overflow-hidden">
                {mine.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-4">
                    <Link href={`/cabinet/reports/${s.id}`} className="link">{formatDate(s.submittedAt, locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</Link>
                    <StatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="mt-8">
            {availability !== "OK" ? (
              <p className="panel p-6 text-lg text-muted">{t(`reason.${closedReason(task) ?? availability}`)}</p>
            ) : !canSubmit ? (
              <p className="rounded-3xl bg-accent/25 p-6 text-lg">{t("cannotSubmit")}</p>
            ) : (
              <SubmissionForm
                mode="create"
                taskId={task.id}
                minPhotos={task.minPhotos}
                requirePhoto={task.requirePhoto}
                requireVideo={task.requireVideo}
              />
            )}
          </div>
        </TaskDetails>
      </div>
    </div>
  );
}
