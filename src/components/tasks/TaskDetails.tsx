import { getLocale, getTranslations } from "next-intl/server";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { daysLeft } from "@/lib/domain/tasks";
import { formatDate, loc } from "@/lib/i18n-helpers";

export type TaskDetailData = {
  titleKy: string;
  titleRu: string;
  descriptionKy: string;
  descriptionRu: string;
  points: number;
  kind: "DEADLINE" | "OPEN";
  startsAt: string;
  endsAt: string | null;
  maxCompletions: number;
  audience: "ALL" | "SCHOOLS" | "PARLIAMENTS" | "DISTRICT";
  requireText: boolean;
  requirePhoto: boolean;
  requireVideo: boolean;
  minPhotos: number;
  completedBy: number;
  category: { nameKy: string; nameRu: string; icon: string; color: string };
  level: { nameKy: string; nameRu: string };
  district: { nameKy: string; nameRu: string } | null;
};

/** Общий блок задания — для публичной страницы и для кабинета. */
export async function TaskDetails({ task, children }: { task: TaskDetailData; children?: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("tasks");
  const c = await getTranslations("common");
  const e = await getTranslations("enums");
  const now = new Date();
  const ended = task.kind === "DEADLINE" && task.endsAt && new Date(task.endsAt) < now;

  return (
    <article className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
      <div>
        <p className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold text-white" style={{ background: task.category.color }}>
            <CategoryIcon icon={task.category.icon} className="h-4 w-4" />
            {loc(task.category, "name", locale)}
          </span>
          <span className="rounded-full bg-ink/5 px-3 py-1 text-sm font-semibold">{loc(task.level, "name", locale)}</span>
        </p>
        <h1 className="display mt-5 text-4xl sm:text-6xl">{loc(task, "title", locale)}</h1>
        <p className="mt-5 whitespace-pre-line text-lg">{loc(task, "description", locale)}</p>

        <h2 className="mt-10 text-2xl font-extrabold tracking-tight">{t("requirements")}</h2>
        <ul className="panel mt-4 grid gap-3 p-5 sm:p-6">
          {task.requireText && <Req>{t("reqText")}</Req>}
          {task.requirePhoto && <Req>{t("reqPhotos", { count: task.minPhotos })}</Req>}
          {task.requireVideo && <Req>{t("reqVideo")}</Req>}
          <Req>{t("maxCompletions", { count: task.maxCompletions })}</Req>
        </ul>
        {children}
      </div>
      <aside className="h-fit rounded-3xl bg-night p-6 text-white lg:sticky lg:top-24">
        <p className="tnum display text-8xl text-accent">{task.points}</p>
        <p className="mt-1 text-sm font-semibold uppercase tracking-wider text-white/70">{c("pts")}</p>
        <dl className="mt-6 grid gap-4 border-t border-white/10 pt-6 text-base [&_dt]:text-white/60">
          <div>
            <dt className="text-sm text-muted">{t("deadline")}</dt>
            <dd className="font-semibold">
              {task.kind === "OPEN"
                ? c("noDeadline")
                : ended
                  ? t("ended")
                  : `${formatDate(task.endsAt!, locale, { day: "numeric", month: "long", year: "numeric" })} · ${c("daysLeft", { count: daysLeft(new Date(task.endsAt!), now) })}`}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("starts")}</dt>
            <dd>{formatDate(task.startsAt, locale, { day: "numeric", month: "long", year: "numeric" })}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("audience")}</dt>
            <dd>
              {e(`audience.${task.audience}`)}
              {task.audience === "DISTRICT" && task.district ? ` — ${loc(task.district, "name", locale)}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{e(`taskKind.${task.kind}`)}</dt>
            <dd className="font-semibold">{t("completedBy", { count: task.completedBy })}</dd>
          </div>
        </dl>
      </aside>
    </article>
  );
}

function Req({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">✓</span>
      <span>{children}</span>
    </li>
  );
}
