import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { ReviewFields } from "@/components/admin/ReviewFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TeamMark } from "@/components/ui/TeamMark";
import { Link } from "@/i18n/navigation";
import { appealDecisionAction, reopenAction, reviewAction } from "@/lib/actions/review";
import { REASON, SPEED_BONUS_SLOTS } from "@/lib/domain/points";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { getReviewItem, requireStaffPage } from "@/lib/queries/admin";

export default async function ReviewItemPage({ params }: PageProps<"/[locale]/admin/review/[id]">) {
  const { id } = await params;
  const actor = await requireStaffPage();
  const [t, e, locale, item] = await Promise.all([getTranslations("admin"), getTranslations("enums"), getLocale(), getReviewItem(actor, id)]);
  if (!item) notFound();
  const { s, duplicates } = item;
  const dt = (d: Date) => formatDate(d, locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const bonusLeft = item.speedBonus && item.acceptedBefore < SPEED_BONUS_SLOTS ? 1 : 0;
  const dupCount = [...duplicates.values()].reduce((n, l) => n + l.length, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
      <div className="grid grid-cols-1 min-w-0 content-start gap-6">
        <Link href="/admin/review" className="link w-fit">← {t("nav.review")}</Link>
        <header className="rounded-3xl bg-night p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: s.task.category.color }}>{loc(s.task.category, "name", locale)}</span>
            <StatusBadge status={s.status} />
            {item.overdue && <span className="rounded-full bg-danger px-3 py-1 text-sm font-bold">{t("queue.overdue")}</span>}
          </div>
          <h1 className="display mt-4 text-3xl sm:text-5xl">{loc(s.task, "title", locale)}</h1>
          <div className="mt-5 flex items-center gap-3">
            <TeamMark name={s.team.name} logoUrl={s.team.logoUrl} size={44} />
            <div className="min-w-0">
              <p className="font-bold">{s.team.name}</p>
              <p className="truncate text-sm text-white/70">
                {s.team.school.name} · {loc(s.team.school.district, "name", locale)}
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm text-white/70">
            {t("review.sentBy", { name: s.author.name, date: dt(s.submittedAt) })}
          </p>
        </header>

        {dupCount > 0 && (
          <div role="alert" className="rounded-3xl border-2 border-danger bg-danger/5 p-5">
            <p className="font-bold text-danger">{t("review.duplicates", { count: dupCount })}</p>
            <ul className="mt-2 grid grid-cols-1 gap-1">
              {[...duplicates.values()].flat().map((d) => (
                <li key={d.id}>
                  {d.canOpen ? (
                    <Link href={`/admin/review/${d.id}`} className="link">
                      {d.team} — {locale === "ru" ? d.taskRu : d.taskKy}
                    </Link>
                  ) : (
                    <span>{d.team} — {locale === "ru" ? d.taskRu : d.taskKy}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="panel grid grid-cols-1 gap-5 p-5 sm:p-8">
          <p className="whitespace-pre-line text-lg">{s.text || "—"}</p>
          {s.videoUrl && (
            <a href={s.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="link w-fit break-all">
              {t("review.video")}: {s.videoUrl}
            </a>
          )}
          {s.files.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {s.files.map((f) => {
                const dup = duplicates.has(f.sha256);
                return (
                  <li key={f.id} className={`relative aspect-square overflow-hidden rounded-2xl bg-line/40 ${dup ? "ring-4 ring-danger" : ""}`}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer">
                      <Image src={f.url} alt="" fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover" />
                    </a>
                    {dup && <span className="absolute left-2 top-2 rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">{t("review.dup")}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-sm text-muted">{s.allowPublic ? t("review.public") : t("review.private")}</p>
        </section>

        {s.appealText && (
          <section className="rounded-3xl bg-accent/25 p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wider">{t("review.appealText")}</h2>
            <p className="mt-2 whitespace-pre-line">{s.appealText}</p>
            {/* Видно и при повторной проверке после удовлетворённой апелляции */}
            {s.appealStatus !== "NONE" && (
              <p className="mt-3 text-sm font-semibold">
                {t("review.appealTitle")}: {e(`appealStatus.${s.appealStatus}`)}
              </p>
            )}
          </section>
        )}

        {item.history.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">{t("review.history")}</h2>
          <ol className="panel mt-4 divide-y divide-ink/5 overflow-hidden">
            {item.history.map((h) => (
              <li key={h.id} className="px-5 py-3 sm:px-6">
                <span className="font-semibold">{t(`audit.actions.${h.action.replaceAll(".", "_")}` as "audit.actions.submission_create")}</span>
                <span className="block text-sm text-muted">
                  {h.user?.name ?? "—"} · {dt(h.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        </section>
        )}
      </div>

      <aside className="grid grid-cols-1 min-w-0 content-start gap-4 lg:sticky lg:top-24">
        <div className="rounded-3xl bg-forest p-6 text-white">
          <p className="text-sm font-semibold uppercase tracking-wider text-white/75">{t("review.max")}</p>
          <p className="tnum display text-7xl text-accent">{s.task.points}</p>
          {s.status === "PENDING" && (
          <p className="mt-2 text-sm text-white/80">
            {item.speedBonus ? t("review.bonusSlots", { used: Math.min(item.acceptedBefore, SPEED_BONUS_SLOTS), total: SPEED_BONUS_SLOTS }) : t("review.bonusOff")}
          </p>
          )}
        </div>

        {s.status === "PENDING" && (
          <div className="panel p-5 sm:p-6">
            <h2 className="display mb-4 text-2xl">{t("review.title")}</h2>
            <ActionForm action={reviewAction} submitLabel={t("review.submit")} variant="accent">
              <input type="hidden" name="submissionId" value={s.id} />
              <ReviewFields max={s.task.points} bonus={bonusLeft} />
            </ActionForm>
          </div>
        )}

        {s.status === "REJECTED" && s.appealStatus === "PENDING" && item.canAppeal && (
          <div className="panel grid grid-cols-1 gap-3 p-5 sm:p-6">
            <h2 className="display text-2xl">{t("review.appealTitle")}</h2>
            {(["1", "0"] as const).map((g) => (
              <ActionForm key={g} action={appealDecisionAction} submitLabel={g === "1" ? t("review.grant") : t("review.deny")} variant={g === "1" ? "primary" : "danger"}>
                <input type="hidden" name="submissionId" value={s.id} />
                <input type="hidden" name="grant" value={g} />
                <label className="grid grid-cols-1 gap-1">
                  <span className="label">{t("review.comment")}</span>
                  <textarea name="comment" rows={2} required maxLength={2000} className="field" />
                </label>
              </ActionForm>
            ))}
          </div>
        )}

        {s.status !== "PENDING" && (
          <div className="panel grid grid-cols-1 gap-2 p-5 sm:p-6">
            <p className="text-sm text-muted">{t("review.reviewedBy", { name: s.reviewer?.name ?? "—" })}</p>
            {s.reviewComment && <p className="rounded-2xl bg-paper p-3">{s.reviewComment}</p>}
            {s.pointsEntries.length > 0 && (
              <ul className="grid grid-cols-1 gap-1">
                {s.pointsEntries.map((p) => (
                  <li key={p.id} className={`flex justify-between gap-3 ${p.reversedBy || p.reversesId ? "text-muted line-through" : ""}`}>
                    <span>{p.reason === REASON.accepted ? t("review.entryMain") : p.reason === REASON.speedBonus ? t("review.entryBonus") : p.reason}</span>
                    <span className="tnum font-extrabold">{p.amount > 0 ? `+${p.amount}` : p.amount}</span>
                  </li>
                ))}
              </ul>
            )}
            {s.appealStatus !== "NONE" && !s.appealText && (
              <p className="text-sm font-semibold">
                {t("review.appealTitle")}: {e(`appealStatus.${s.appealStatus}`)}
              </p>
            )}
          </div>
        )}

        {s.status === "ACCEPTED" && actor.role === "ADMIN" && (
          <div className="panel p-5 sm:p-6">
            <h2 className="text-xl font-extrabold">{t("review.reopenTitle")}</h2>
            <p className="mb-3 text-sm text-muted">{t("review.reopenHint")}</p>
            <ActionForm action={reopenAction} submitLabel={t("review.reopen")} variant="danger" confirm={t("review.reopenConfirm")}>
              <input type="hidden" name="submissionId" value={s.id} />
              <label className="grid grid-cols-1 gap-1">
                <span className="label">{t("fields.reason")}</span>
                <input name="reason" required minLength={5} maxLength={500} className="field" />
              </label>
            </ActionForm>
          </div>
        )}
      </aside>
    </div>
  );
}
