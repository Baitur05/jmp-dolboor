import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TeamMark } from "@/components/ui/TeamMark";
import { formatNumber } from "@/lib/i18n-helpers";
import type { RatingRow } from "@/lib/queries/rating";
import { FormGuide } from "./FormGuide";

const MEDAL = ["var(--jmp-gold)", "var(--jmp-silver)", "var(--jmp-bronze)"];
/** Ступени: низ у карточек общий, каждая следующая начинается ниже — при любом содержимом. */
const STEP = ["", "md:mt-10", "md:mt-20"];

/**
 * Первые три места слева направо, карточки спускаются ступенями.
 * Кубки стоят над карточками только в завершённом сезоне: пока он идёт, победителей ещё нет.
 */
export function Podium({ rows }: { rows: RatingRow[] }) {
  const locale = useLocale();
  const c = useTranslations("common");
  const t = useTranslations("rating");
  const top = rows.slice(0, 3);
  if (top.length === 0) return null;
  const leaderPoints = top[0].points;

  return (
    <ol className={`grid gap-3 md:grid-cols-3 md:gap-4 ${top.some((r) => r.prize) ? "md:pt-28" : ""}`}>
      {top.map((r, i) => (
        <li key={r.team.id} data-points={r.points} className={`rise relative flex min-w-0 flex-col ${STEP[i]}`} style={{ animationDelay: `${i * 90}ms` }}>
          {/* Нижние 13 % рисунка пустые: сдвигаем, чтобы кубок стоял на карточке */}
          {r.prize && (
            <Image
              src={`/art/place-${r.prize.place}.svg`}
              alt=""
              width={160}
              height={160}
              className="pointer-events-none z-10 mx-auto -mb-[15px] h-28 w-28 md:absolute md:inset-x-0 md:bottom-full md:-mb-[17px] md:h-32 md:w-32"
            />
          )}
          <Link
            href={`/teams/${r.team.id}`}
            className="group flex min-w-0 flex-1 flex-col rounded-3xl border border-ink/10 bg-surface p-5 transition-colors hover:border-ink/40"
          >
            <span className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 items-center rounded-full px-3 text-sm font-extrabold text-ink" style={{ background: MEDAL[i] }}>
                #{r.rank}
              </span>
              {i === 0 && <span className="text-sm font-semibold uppercase tracking-wider text-muted">{t("winner")}</span>}
            </span>

            <span className="mt-4 flex items-center gap-3">
              <TeamMark name={r.team.name} logoUrl={r.team.logoUrl} size={48} />
              <span className="min-w-0">
                <span className="block truncate text-xl font-extrabold tracking-tight group-hover:underline">{r.team.name}</span>
                <span className="block truncate text-sm text-muted">{locale === "ru" ? r.team.districtRu : r.team.districtKy}</span>
              </span>
            </span>

            {r.form && (
              <span className="mt-3 block">
                <span className="mb-1 block text-sm text-muted" aria-hidden="true">{t("form")}</span>
                <FormGuide form={r.form} />
              </span>
            )}

            <span className="mt-auto pt-4">
              <span className="tnum display block text-5xl">{formatNumber(r.points, locale)}</span>
              <span className="mt-1 block text-sm font-semibold uppercase tracking-wider text-muted">
                {i === 0 ? c("pts") : t("gapFinished", { count: leaderPoints - r.points })}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
