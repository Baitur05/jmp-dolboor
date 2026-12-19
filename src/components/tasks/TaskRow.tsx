import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { daysLeft } from "@/lib/domain/tasks";
import { formatDate, loc } from "@/lib/i18n-helpers";
import type { TaskListItem } from "@/lib/queries/public";

/** Строка задания: цветная метка категории слева, баллы и срок справа. */
export async function TaskRow({ task, now, href }: { task: TaskListItem; now: Date; href?: string }) {
  const locale = await getLocale();
  const t = await getTranslations("tasks");
  const c = await getTranslations("common");
  const ended = task.kind === "DEADLINE" && task.endsAt && new Date(task.endsAt) < now;
  const left = task.endsAt ? daysLeft(new Date(task.endsAt), now) : null;

  return (
    <li>
      <Link href={href ?? `/tasks/${task.id}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-4 px-4 py-5 transition-colors hover:bg-paper/70 sm:px-6">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: task.category.color }}>
          <CategoryIcon icon={task.category.icon} />
        </span>
        <span className="min-w-0">
          <span className="block text-lg font-bold leading-snug tracking-tight group-hover:underline">{loc(task, "title", locale)}</span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
            <span>{loc(task.category, "name", locale)}</span>
            <span>{loc(task.level, "name", locale)}</span>
            <span>{t("completedBy", { count: task.completedBy })}</span>
          </span>
        </span>
        <span className="text-right">
          <span className="tnum display block text-4xl">{task.points}</span>
          <span className="block text-xs uppercase tracking-wide text-muted">{c("pts")}</span>
          <span className={`mt-2 block text-sm font-semibold ${ended ? "text-muted" : left !== null && left <= 3 ? "text-danger" : "text-forest"}`}>
            {task.kind === "OPEN"
              ? c("noDeadline")
              : ended
                ? t("ended")
                : left !== null && left <= 14
                  ? c("daysLeft", { count: left })
                  : formatDate(task.endsAt!, locale)}
          </span>
        </span>
      </Link>
    </li>
  );
}
