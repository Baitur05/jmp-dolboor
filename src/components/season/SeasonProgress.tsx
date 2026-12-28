import { useLocale, useTranslations } from "next-intl";
import { daysLeft, seasonProgress } from "@/lib/domain/tasks";
import { formatDate } from "@/lib/i18n-helpers";
import type { SeasonInfo } from "@/lib/queries/rating";

/** Сезон: сколько дней осталось и полоса от начала до конца. Стоит на белой карточке. */
export function SeasonProgress({ season, className = "" }: { season: SeasonInfo; className?: string }) {
  const t = useTranslations("home");
  const locale = useLocale();
  const left = daysLeft(new Date(season.endsAt));
  const percent = seasonProgress(new Date(season.startsAt), new Date(season.endsAt));
  return (
    <div className={className}>
      <p className="font-semibold text-muted">{t("season", { name: season.name })}</p>
      <p className="mt-1 flex items-baseline gap-2.5">
        <span className="tnum display text-6xl lg:text-5xl">{left}</span>
        <span className="text-lg font-bold">{t("daysShort", { count: left })}</span>
      </p>
      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink/10 lg:mt-3"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t("seasonProgress", { percent })}
      >
        <div className="grow-x h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 flex justify-between gap-3 text-muted" aria-hidden="true">
        <span>{formatDate(season.startsAt, locale)}</span>
        <span>{formatDate(season.endsAt, locale)}</span>
      </p>
    </div>
  );
}
