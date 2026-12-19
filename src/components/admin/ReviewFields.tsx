"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

/** Поля решения жюри: баллы видны только при «Принять». */
export function ReviewFields({ max, bonus }: { max: number; bonus: number }) {
  const t = useTranslations("admin.review");
  const [decision, setDecision] = useState<"ACCEPTED" | "NEEDS_REVISION" | "REJECTED">("ACCEPTED");
  const [points, setPoints] = useState(max);
  const partial = decision === "ACCEPTED" && points < max;
  const commentRequired = decision !== "ACCEPTED" || partial;
  const options = [
    { v: "ACCEPTED", cls: "peer-checked:bg-success peer-checked:text-white peer-checked:border-success" },
    { v: "NEEDS_REVISION", cls: "peer-checked:bg-accent peer-checked:text-accent-ink peer-checked:border-accent" },
    { v: "REJECTED", cls: "peer-checked:bg-danger peer-checked:text-white peer-checked:border-danger" },
  ] as const;
  return (
    <>
      <fieldset className="grid grid-cols-1 gap-2">
        <legend className="label mb-2">{t("decision")}</legend>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
          {options.map((o) => (
            <label key={o.v} className="relative">
              <input
                type="radio"
                name="decision"
                value={o.v}
                checked={decision === o.v}
                onChange={() => setDecision(o.v)}
                className="peer sr-only"
              />
              <span className={`flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border-2 border-ink/10 px-4 text-center font-bold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue ${o.cls}`}>
                {t(`decisions.${o.v}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {decision === "ACCEPTED" && (
        <label className="grid grid-cols-1 gap-1">
          <span className="label">{t("points", { max })}</span>
          <input
            name="awardedPoints"
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            required
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
            className="field tnum max-w-40 text-2xl font-extrabold"
          />
          {partial && <span className="text-sm font-semibold text-warning">{t("partial")}</span>}
          {bonus > 0 && <span className="text-sm text-success">{t("bonus", { bonus: Math.max(1, Math.round(points * 0.1)) })}</span>}
        </label>
      )}
      <label className="grid grid-cols-1 gap-1">
        <span className="label">
          {t("comment")} {commentRequired && <span className="text-danger">*</span>}
        </span>
        <textarea name="comment" rows={4} maxLength={2000} required={commentRequired} className="field" placeholder={commentRequired ? t("commentRequired") : t("commentOptional")} />
      </label>
    </>
  );
}
