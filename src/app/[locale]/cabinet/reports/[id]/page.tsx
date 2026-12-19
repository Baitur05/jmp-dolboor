import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AppealForm, WithdrawButton } from "@/components/reports/ReportActions";
import { SubmissionForm } from "@/components/reports/SubmissionForm";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { canAppeal, canReviseReport, canWithdrawReport } from "@/lib/permissions";
import { requireCabinet } from "@/lib/queries/cabinet";

export default async function ReportPage({ params, searchParams }: PageProps<"/[locale]/cabinet/reports/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireCabinet();
  const s = await db.submission.findUnique({
    where: { id },
    include: { task: true, files: true, author: { select: { name: true } } },
  });
  // Чужой отчёт — 404, чтобы не раскрывать его существование
  if (!s || s.teamId !== ctx.team.id) notFound();
  const [t, f, e, c, locale] = await Promise.all([
    getTranslations("cabinet.reports"),
    getTranslations("cabinet.form"),
    getTranslations("enums"),
    getTranslations("common"),
    getLocale(),
  ]);
  const canEdit = canWithdrawReport(ctx.actor, ctx.team, s);
  const canRevise = canReviseReport(ctx.actor, ctx.team, s);
  const mayAppeal = canAppeal(ctx.actor, ctx.team, s);
  const initial = {
    text: s.text,
    videoUrl: s.videoUrl,
    allowPublic: s.allowPublic,
    files: s.files.map((x) => ({ id: x.id, url: x.url })),
  };

  return (
    <div className="grid gap-6">
      <Link href="/cabinet/reports" className="link">← {c("back")}</Link>
      {sp.sent && (
        <p role="status" className="rise flex items-center gap-3 rounded-2xl bg-success p-4 font-semibold text-white"><span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20">✓</span>{f("sent")}</p>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl bg-night p-6 text-white sm:p-8">
        <div>
          <Link href={`/cabinet/tasks/${s.taskId}`} className="display block text-3xl hover:underline sm:text-4xl">{loc(s.task, "title", locale)}</Link>
          <p className="mt-2 text-sm text-white/70">
            {t("submitted")}: {formatDate(s.submittedAt, locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · {t("author")}: {s.author.name}
          </p>
        </div>
        <div className="text-right">
          <StatusBadge status={s.status} />
          {s.awardedPoints ? <p className="tnum display mt-3 text-6xl text-accent">+{s.awardedPoints}</p> : null}
        </div>
      </header>

      {s.reviewComment && (
        <section className="rounded-3xl bg-accent/25 p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider">{t("comment")}</h2>
          <p className="mt-1 whitespace-pre-line">{s.reviewComment}</p>
        </section>
      )}
      {s.appealStatus !== "NONE" && (
        <p className="panel p-4">
          {t("appealStatus")}: <strong>{e(`appealStatus.${s.appealStatus}`)}</strong>
        </p>
      )}

      {canEdit || canRevise ? (
        <SubmissionForm
          mode={canRevise ? "revise" : "edit"}
          submissionId={s.id}
          minPhotos={s.task.minPhotos}
          requirePhoto={s.task.requirePhoto}
          requireVideo={s.task.requireVideo}
          initial={initial}
        />
      ) : (
        <section className="panel grid gap-5 p-5 sm:p-8">
          <p className="whitespace-pre-line text-lg">{s.text}</p>
          {s.videoUrl && (
            <p>
              {t("video")}: <a href={s.videoUrl} className="link break-all" target="_blank" rel="noopener noreferrer nofollow">{s.videoUrl}</a>
            </p>
          )}
          {s.files.length > 0 && (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {s.files.map((file) => (
                <li key={file.id} className="relative aspect-square overflow-hidden rounded-2xl bg-line/40">
                  <a href={file.url} target="_blank" rel="noopener noreferrer">
                    <Image src={file.url} alt="" fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {canEdit && <WithdrawButton id={s.id} />}
      {mayAppeal && <AppealForm id={s.id} />}
    </div>
  );
}
