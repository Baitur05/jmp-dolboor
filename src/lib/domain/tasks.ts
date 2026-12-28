export type TaskForAvailability = {
  status: "DRAFT" | "PUBLISHED" | "FINISHED" | "ARCHIVED";
  kind: "DEADLINE" | "OPEN";
  startsAt: Date;
  endsAt: Date | null;
  audience: "ALL" | "SCHOOLS" | "PARLIAMENTS" | "DISTRICT";
  districtId: string | null;
  maxCompletions: number;
};

export type TeamForAvailability = {
  schoolType: "SCHOOL" | "PARLIAMENT";
  districtId: string;
};

export type AvailabilityReason =
  | "OK"
  | "NOT_PUBLISHED"
  | "NOT_STARTED"
  | "DEADLINE_PASSED"
  | "AUDIENCE"
  | "LIMIT_REACHED";

export function audienceMatches(task: Pick<TaskForAvailability, "audience" | "districtId">, team: TeamForAvailability) {
  switch (task.audience) {
    case "ALL":
      return true;
    case "SCHOOLS":
      return team.schoolType === "SCHOOL";
    case "PARLIAMENTS":
      return team.schoolType === "PARLIAMENT";
    case "DISTRICT":
      return task.districtId === team.districtId;
  }
}

/**
 * Можно ли команде отправить новый отчёт.
 * activeCount — отчёты команды по заданию в статусах PENDING / NEEDS_REVISION / ACCEPTED.
 */
export function submissionAvailability(
  task: TaskForAvailability,
  team: TeamForAvailability,
  activeCount: number,
  now: Date = new Date(),
): AvailabilityReason {
  // Завершённое задание — это истёкший срок, а не «не опубликовано»
  if (task.status === "FINISHED") return "DEADLINE_PASSED";
  if (task.status !== "PUBLISHED") return "NOT_PUBLISHED";
  if (task.startsAt > now) return "NOT_STARTED";
  if (task.kind === "DEADLINE" && task.endsAt && task.endsAt < now) return "DEADLINE_PASSED";
  if (!audienceMatches(task, team)) return "AUDIENCE";
  if (activeCount >= task.maxCompletions) return "LIMIT_REACHED";
  return "OK";
}

type TaskWindow = Pick<TaskForAvailability, "status" | "kind"> & { startsAt: Date | string; endsAt: Date | string | null };

/** Задание, по которому сейчас принимают отчёты. */
export function isTaskOpen(task: TaskWindow, now: Date = new Date()) {
  return (
    task.status === "PUBLISHED" &&
    new Date(task.startsAt) <= now &&
    (task.kind === "OPEN" || !task.endsAt || new Date(task.endsAt) >= now)
  );
}

export const TASK_STATES = ["active", "finished", "archived"] as const;
export type TaskState = (typeof TASK_STATES)[number];

/**
 * Раздел, в котором задание видят посетители и команды.
 * «Завершены» — и те, что закрыл администратор, и те, у которых вышел срок.
 */
export function taskState(task: TaskWindow, now: Date = new Date()): TaskState {
  if (task.status === "ARCHIVED") return "archived";
  if (task.status === "FINISHED") return "finished";
  if (task.kind === "DEADLINE" && task.endsAt && new Date(task.endsAt) < now) return "finished";
  return "active";
}

/** Задание закрыл администратор — причина важнее «срок истёк». */
export function closedReason(task: Pick<TaskForAvailability, "status">) {
  return task.status === "FINISHED" || task.status === "ARCHIVED" ? task.status : null;
}

/** Раздел из адреса, а если его не выбирали — первый, где есть задания. */
export function pickTaskState(requested: string, counts: Record<TaskState, number>): TaskState {
  return TASK_STATES.find((s) => s === requested) ?? TASK_STATES.find((s) => counts[s] > 0) ?? "active";
}

export function countStates(tasks: TaskWindow[], now: Date = new Date()): Record<TaskState, number> {
  const counts = { active: 0, finished: 0, archived: 0 };
  for (const t of tasks) counts[taskState(t, now)]++;
  return counts;
}

/** Тип задания из адреса; посторонние значения означают «все». */
export function parseKind(value: string): "" | "DEADLINE" | "OPEN" {
  return value === "DEADLINE" || value === "OPEN" ? value : "";
}

/** Задания по категориям, в порядке категорий. Пустые категории пропускаются. */
export function groupByCategory<C extends { id: string }, T extends { category: { id: string } }>(categories: C[], tasks: T[]) {
  return categories
    .map((category) => ({ category, tasks: tasks.filter((t) => t.category.id === category.id) }))
    .filter((g) => g.tasks.length > 0);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysLeft(endsAt: Date, now: Date = new Date()) {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS));
}

/** Число полных рабочих дней (пн–пт) между датами. */
export function businessDaysBetween(from: Date, to: Date): number {
  if (to <= from) return 0;
  let count = 0;
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    const d = cursor.getDay();
    if (d !== 0 && d !== 6) count++;
  }
  return count;
}

export const REVIEW_SLA_BUSINESS_DAYS = 3;

export function isReviewOverdue(submittedAt: Date, now: Date = new Date()) {
  return businessDaysBetween(submittedAt, now) > REVIEW_SLA_BUSINESS_DAYS;
}

/** Доля прошедшего сезона, 0–100. */
export function seasonProgress(startsAt: Date, endsAt: Date, now: Date = new Date()) {
  const total = endsAt.getTime() - startsAt.getTime();
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round(((now.getTime() - startsAt.getTime()) / total) * 100)));
}
