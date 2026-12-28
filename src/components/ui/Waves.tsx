"use client";

import { useEffect, useId, useRef } from "react";
import css from "./Waves.module.css";

const PERIOD = 1440;
const HEIGHT = 260;

export type Wave = {
  /** Уровень гребня сверху, из 260. */
  level: number;
  /** Изгибы: [высота, гребней на период, сдвиг]. */
  bends: [number, number, number][];
  /** Цвет и прозрачность у гребня и внизу. */
  from: [string, number];
  to: [string, number];
};

function wavePath({ level, bends }: Wave) {
  const points: string[] = [];
  for (let x = 0; x <= PERIOD * 2; x += 30) {
    const y = bends.reduce((sum, [amp, count, shift]) => sum + amp * Math.sin((x / PERIOD) * count * 2 * Math.PI + shift), level);
    points.push(`${x} ${y.toFixed(1)}`);
  }
  return `M${points.join("L")}V${HEIGHT}H0Z`;
}

/** Плавная граница между секциями: волны медленно плывут, каждая переходит в следующий цвет. */
export function Waves({ waves, slow }: { waves: Wave[]; slow?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // За пределами экрана движение останавливается, чтобы не тратить батарею
    const seen = new IntersectionObserver(([entry]) => el.classList.toggle(css.paused, !entry.isIntersecting));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <div ref={ref} className={`${css.waves} ${slow ? css.slow : ""}`} aria-hidden="true">
      {waves.map((w, i) => (
        <svg key={i} className={css.wave} viewBox={`0 0 ${PERIOD * 2} ${HEIGHT}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id={`${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={w.from[0]} stopOpacity={w.from[1]} />
              <stop offset="0.75" stopColor={w.to[0]} stopOpacity={w.to[1]} />
            </linearGradient>
          </defs>
          <path d={wavePath(w)} fill={`url(#${id}-${i})`} />
        </svg>
      ))}
    </div>
  );
}
