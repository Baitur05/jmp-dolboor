"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { FormError, fields, id, ok, toFormError, type FormState } from "@/lib/admin/form";
import { db } from "@/lib/db";
import { TAGS } from "@/lib/queries/rating";
import { adjustPoints, decideAppeal, reopenSubmission, reverseEntry, reviewSubmission, type ServiceResult } from "@/lib/services/review";
import { cleanText } from "@/lib/sanitize";
import { requireAdmin, requireStaff } from "@/lib/session";

/** Рейтинг пересчитывается сразу после каждого изменения баллов. */
function refreshRating() {
  updateTag(TAGS.rating);
  updateTag(TAGS.feed);
  revalidateTag(TAGS.teams, "max");
  revalidatePath("/[locale]/admin", "layout");
  revalidatePath("/[locale]/cabinet", "layout");
}

function unwrap(r: ServiceResult) {
  if (!r.ok) throw new FormError(r.error);
}

const reviewSchema = z.object({
  submissionId: id,
  decision: z.enum(["ACCEPTED", "NEEDS_REVISION", "REJECTED"]),
  awardedPoints: z.coerce.number().int().optional(),
  comment: z.string().max(2000).optional(),
});

export async function reviewAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireStaff();
    const input = reviewSchema.parse(fields(fd));
    unwrap(
      await reviewSubmission(db, actor, {
        ...input,
        comment: input.comment ? cleanText(input.comment) : null,
        awardedPoints: input.decision === "ACCEPTED" ? (input.awardedPoints ?? null) : null,
      }),
    );
    refreshRating();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

const appealSchema = z.object({ submissionId: id, grant: z.enum(["1", "0"]), comment: z.string().max(2000).default("") });

export async function appealDecisionAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireStaff();
    const input = appealSchema.parse(fields(fd));
    unwrap(await decideAppeal(db, actor, { submissionId: input.submissionId, grant: input.grant === "1", comment: cleanText(input.comment) }));
    refreshRating();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

const reasonSchema = z.string().max(500).default("");

export async function reopenAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ submissionId: id, reason: reasonSchema }).parse(fields(fd));
    unwrap(await reopenSubmission(db, actor, { submissionId: input.submissionId, reason: cleanText(input.reason) }));
    refreshRating();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

export async function adjustPointsAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ teamId: id, amount: z.coerce.number().int(), reason: reasonSchema }).parse(fields(fd));
    unwrap(await adjustPoints(db, actor, { ...input, reason: cleanText(input.reason) }));
    refreshRating();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

export async function reverseEntryAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ entryId: id, reason: reasonSchema }).parse(fields(fd));
    unwrap(await reverseEntry(db, actor, { entryId: input.entryId, reason: cleanText(input.reason) }));
    refreshRating();
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}
