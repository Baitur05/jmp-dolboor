import { audienceMatches, type TaskForAvailability, type TeamForAvailability } from "./tasks";

/** Сколько последних заданий показывать у команды — как «форма» в футбольной таблице. */
export const FORM_LENGTH = 6;

export type FormTask = Pick<TaskForAvailability, "status" | "kind" | "startsAt" | "endsAt" | "audience" | "districtId"> & {
  id: string;
  titleKy: string;
  titleRu: string;
};

export type FormSubmission = {
  taskId: string;
  status: "PENDING" | "ACCEPTED" | "NEEDS_REVISION" | "REJECTED" | "WITHDRAWN";
  reviewedAt: Date | null;
};

export type FormItem = { taskId: string; titleKy: string; titleRu: string; done: boolean };

/**
 * Последние задания команды с результатом, от старых к новым.
 * Выполнено — отчёт принят. Не выполнено — срок вышел, а принятого отчёта нет.
 * Задание, которое ещё можно сдать или которое сейчас проверяют, результата не имеет и не показывается.
 * asOf — дата заморозки рейтинга: принятое позже не раскрываем.
 */
export function recentForm(
  tasks: FormTask[],
  submissions: FormSubmission[],
  team: TeamForAvailability & { createdAt: Date },
  asOf: Date,
  length: number = FORM_LENGTH,
): FormItem[] {
  const byTask = new Map<string, FormSubmission[]>();
  for (const s of submissions) byTask.set(s.taskId, [...(byTask.get(s.taskId) ?? []), s]);

  const results: (FormItem & { at: number })[] = [];
  for (const task of tasks) {
    if (task.status === "DRAFT" || task.startsAt > asOf) continue;
    const own = byTask.get(task.id) ?? [];
    const item = { taskId: task.id, titleKy: task.titleKy, titleRu: task.titleRu };

    const accepted = own
      .filter((s) => s.status === "ACCEPTED" && s.reviewedAt && s.reviewedAt <= asOf)
      .map((s) => s.reviewedAt!.getTime());
    if (accepted.length > 0) {
      results.push({ ...item, done: true, at: Math.min(...accepted) });
      continue;
    }

    const expired = task.kind === "DEADLINE" && !!task.endsAt && task.endsAt < asOf;
    if (!expired && task.status !== "FINISHED") continue;
    if (own.some((s) => s.status === "PENDING" || s.status === "NEEDS_REVISION" || s.status === "ACCEPTED")) continue;
    if (!audienceMatches(task, team)) continue;
    const closedAt = expired ? task.endsAt! : task.startsAt;
    // Команда появилась уже после этого задания
    if (team.createdAt > closedAt) continue;
    results.push({ ...item, done: false, at: closedAt.getTime() });
  }

  return results
    .sort((a, b) => a.at - b.at || a.taskId.localeCompare(b.taskId))
    .slice(-length)
    .map(({ taskId, titleKy, titleRu, done }) => ({ taskId, titleKy, titleRu, done }));
}
