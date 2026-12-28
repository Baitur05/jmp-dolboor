"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { RATING_PREVIEW } from "@/lib/domain/standings";
import type { RatingRow, SeasonOption } from "@/lib/queries/rating";
import { FormLegend } from "./FormGuide";
import { Podium } from "./Podium";
import { RatingTable } from "./RatingTable";

/**
 * Рейтинг на главной и выбор года. Текущий сезон — одним списком,
 * у завершённого три призёра стоят карточками с кубками, остальные в таблице.
 * Первые строки приходят с сервера, другой год и полный список подгружаются.
 */
export function RatingBoard({
  seasons,
  initial,
  rows: firstRows,
  total: firstTotal,
  frozenNote,
}: {
  seasons: SeasonOption[];
  initial: string;
  rows: RatingRow[];
  total: number;
  frozenNote: string | null;
}) {
  const t = useTranslations("rating");
  const c = useTranslations("common");
  // null — то, что пришло с сервером; при обновлении страницы оно остаётся свежим
  const [loaded, setLoaded] = useState<{ season: string; rows: RatingRow[] } | null>(null);
  const [chosen, setChosen] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const lastRequest = useRef(0);

  async function load(season: string, expand: boolean) {
    const request = ++lastRequest.current;
    setChosen(season);
    if (season === initial && !expand) {
      setLoaded(null);
      setExpanded(false);
      setState("idle");
      return;
    }
    setState("loading");
    try {
      const r = await fetch(`/api/rating?season=${encodeURIComponent(season)}`);
      if (!r.ok) throw new Error(String(r.status));
      const data = (await r.json()) as { rows: RatingRow[] };
      if (request !== lastRequest.current) return;
      setLoaded({ season, rows: data.rows });
      setExpanded(expand);
      setState("idle");
    } catch {
      if (request !== lastRequest.current) return;
      // Показанная таблица остаётся на месте, выбор возвращается к ней
      setChosen(loaded?.season ?? initial);
      setState("error");
    }
  }

  const shown = seasons.find((s) => s.id === (loaded?.season ?? initial));
  const rows = loaded?.rows ?? firstRows;
  const total = loaded ? loaded.rows.length : firstTotal;
  const finished = !!shown && !shown.active;
  const visible = expanded ? rows : rows.slice(0, RATING_PREVIEW);

  return (
    <>
      <SectionHeading
        id="rating"
        index="01"
        title={t("title")}
        aside={
          seasons.length > 1 && (
            <div className="w-full sm:w-auto">
              <label htmlFor="rating-season" className="label">{t("season")}</label>
              <select
                id="rating-season"
                className="field sm:w-72"
                value={chosen}
                onChange={(e) => load(e.target.value, false)}
                autoComplete="off"
              >
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>{s.active ? t("seasonNow", { season: s.name }) : s.name}</option>
                ))}
              </select>
            </div>
          )
        }
      />
      {frozenNote && shown?.active && (
        <p className="mb-6 rounded-2xl border border-warning/30 bg-warning/5 p-4 text-warning">{frozenNote}</p>
      )}
      {state === "error" && <p role="alert" className="mb-4 font-semibold text-danger">{c("error")}</p>}
      <div aria-live="polite" aria-busy={state === "loading"} className={`transition-opacity ${state === "loading" ? "opacity-50" : ""}`}>
        {visible.length === 0 ? (
          <p className="rounded-3xl border border-ink/10 bg-surface py-10 text-center text-muted">{c("empty")}</p>
        ) : (
          <div className="grid gap-6">
            {finished && <Podium rows={visible} />}
            {(!finished || visible.length > 3) && (
              <RatingTable rows={finished ? visible.slice(3) : visible} showChange={!finished} leaderPoints={visible[0].points} />
            )}
          </div>
        )}
      </div>
      {total > visible.length && (
        <div className="mt-6 text-center">
          <button
            type="button"
            className="btn-ghost"
            disabled={state === "loading"}
            onClick={() => (loaded ? setExpanded(true) : load(chosen, true))}
          >
            {state === "loading" ? c("loading") : t("showAll", { count: total })}
          </button>
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-3">
          <FormLegend />
          <p className="text-sm text-muted">{t("tieNote")}</p>
        </div>
        <Link href="/live" className="btn-ghost">{t("projector")} →</Link>
      </div>
    </>
  );
}
