/**
 * Правила баллов (чистая логика, без БД).
 * 1. Баллы — только при ACCEPTED (planReview возвращает записи только для него).
 * 2. Частичное выполнение (меньше максимума) — комментарий обязателен.
 * 3. Ручное начисление/снятие — только с причиной (manualAdjustmentSchema).
 * 4. Отмена — обратной записью (planReversal), не удалением.
 * 5. Бонус за скорость: первые 3 принятых отчёта по заданию получают +10 %.
 */
import { z } from "zod";

export type ReviewDecision = "ACCEPTED" | "NEEDS_REVISION" | "REJECTED";

export const SPEED_BONUS_SLOTS = 3;
export const SPEED_BONUS_RATE = 0.1;

export const REASON = {
  accepted: "submission.accepted",
  speedBonus: "submission.speedBonus",
} as const;

export type ReviewInput = {
  decision: ReviewDecision;
  maxPoints: number;
  awardedPoints?: number | null;
  comment?: string | null;
  /** Сколько отчётов по этому заданию уже принято до текущего. */
  acceptedBefore: number;
  speedBonusEnabled: boolean;
};

export type PlannedEntry = { amount: number; reason: string };

export type ReviewPlan =
  | {
      ok: true;
      status: ReviewDecision;
      awardedPoints: number | null;
      comment: string | null;
      entries: PlannedEntry[];
    }
  | { ok: false; error: "COMMENT_REQUIRED" | "POINTS_OUT_OF_RANGE" };

export function speedBonus(points: number, acceptedBefore: number, enabled: boolean): number {
  if (!enabled || acceptedBefore >= SPEED_BONUS_SLOTS || points <= 0) return 0;
  return Math.max(1, Math.round(points * SPEED_BONUS_RATE));
}

export function planReview(input: ReviewInput): ReviewPlan {
  const comment = input.comment?.trim() || null;

  if (input.decision !== "ACCEPTED") {
    // Команде нужно понимать, что исправить — комментарий обязателен.
    if (!comment) return { ok: false, error: "COMMENT_REQUIRED" };
    return { ok: true, status: input.decision, awardedPoints: null, comment, entries: [] };
  }

  const awarded = input.awardedPoints ?? input.maxPoints;
  if (!Number.isInteger(awarded) || awarded < 1 || awarded > input.maxPoints) {
    return { ok: false, error: "POINTS_OUT_OF_RANGE" };
  }
  if (awarded < input.maxPoints && !comment) return { ok: false, error: "COMMENT_REQUIRED" };

  const entries: PlannedEntry[] = [{ amount: awarded, reason: REASON.accepted }];
  const bonus = speedBonus(awarded, input.acceptedBefore, input.speedBonusEnabled);
  if (bonus > 0) entries.push({ amount: bonus, reason: REASON.speedBonus });

  return { ok: true, status: "ACCEPTED", awardedPoints: awarded, comment, entries };
}

export const manualAdjustmentSchema = z.object({
  teamId: z.string().min(1),
  amount: z
    .number()
    .int()
    .refine((n) => n !== 0, "zero")
    .refine((n) => Math.abs(n) <= 10000, "too_large"),
  reason: z.string().trim().min(5).max(500),
});

export type ReversibleEntry = {
  id: string;
  amount: number;
  reason: string;
  reversesId: string | null;
  reversedBy: { id: string } | null;
};

export function planReversal(
  entry: ReversibleEntry,
  reason: string,
): { ok: true; amount: number; reason: string; reversesId: string } | { ok: false; error: "ALREADY_REVERSED" | "IS_REVERSAL" | "REASON_REQUIRED" } {
  if (entry.reversedBy) return { ok: false, error: "ALREADY_REVERSED" };
  if (entry.reversesId) return { ok: false, error: "IS_REVERSAL" };
  const r = reason.trim();
  if (r.length < 5) return { ok: false, error: "REASON_REQUIRED" };
  return { ok: true, amount: -entry.amount, reason: r, reversesId: entry.id };
}
