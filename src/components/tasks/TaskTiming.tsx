import { getLocale, getTranslations } from "next-intl/server";
import { daysLeft, taskState, type TaskForAvailability } from "@/lib/domain/tasks";
import { formatDate } from "@/lib/i18n-helpers";

type Timed = Pick<TaskForAvailability, "status" | "kind"> & { startsAt: Date | string; endsAt: Date | string | null };

const LONG = { day: "numeric", month: "long", year: "numeric" } as const;

/** Срок задания словами. Закрытое администратором задание не показывает оставшиеся дни. */
export async function TaskTiming({ task, now = new Date(), full = false }: { task: Timed; now?: Date; full?: boolean }) {
  const [t, c, e, locale] = await Promise.all([getTranslations("tasks"), getTranslations("common"), getTranslations("enums"), getLocale()]);
  if (taskState(task, now) !== "active") return task.status === "PUBLISHED" ? t("ended") : e(`taskStatus.${task.status}`);
  if (new Date(task.startsAt) > now) return t("startsOn", { date: formatDate(task.startsAt, locale) });
  if (task.kind === "OPEN" || !task.endsAt) return c("noDeadline");
  const left = daysLeft(new Date(task.endsAt), now);
  if (full) return `${formatDate(task.endsAt, locale, LONG)} · ${c("daysLeft", { count: left })}`;
  return left <= 14 ? c("daysLeft", { count: left }) : formatDate(task.endsAt, locale);
}
