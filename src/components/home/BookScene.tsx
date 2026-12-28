"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import css from "./BookScene.module.css";

/** Слои сцены от дальнего к ближнему. depth — насколько слой сдвигается за указателем. */
const LAYERS = [
  { name: "sun", left: "34.14%", top: "14.40%", width: "12.57%", height: "14.40%", w: 176, h: 178, depth: -5 },
  { name: "book", left: "4.86%", top: "36.73%", width: "92.00%", height: "54.21%", w: 1288, h: 670, depth: 2 },
  { name: "mount", left: "12.29%", top: "13.27%", width: "68.57%", height: "46.93%", w: 960, h: 580, depth: -1 },
  { name: "front", left: "15.43%", top: "39.48%", width: "65.43%", height: "20.55%", w: 916, h: 254, depth: 1.5 },
  { name: "river", left: "39.00%", top: "45.63%", width: "44.57%", height: "48.87%", w: 624, h: 604, depth: 2 },
  { name: "cloud1", left: "12.14%", top: "27.35%", width: "12.57%", height: "7.28%", w: 176, h: 90, depth: 9 },
  { name: "cloud2", left: "67.00%", top: "17.64%", width: "9.86%", height: "5.99%", w: 138, h: 74, depth: -8 },
  { name: "plane", left: "14.86%", top: "18.77%", width: "14.29%", height: "5.50%", w: 200, h: 68, depth: 13 },
] as const;

/** Линии течения по реке, в координатах 1600 × 1413. */
const FLOW = [
  "M808 738L819 743L828 749L835 756L840 765L843 775L844 786L842 800L839 814L836 827L833 835L832 843L834 851L838 860L845 870L853 880L862 891L872 902L880 913L889 929L897 952L905 979L909 1004L913 1031L916 1066L918 1106L920 1153L921 1206L931 1229L947 1240L966 1255L987 1275",
  "M820 728L832 733L841 739L849 746L854 755L858 765L860 777L859 791L856 806L853 822L851 836L850 848L852 857L856 866L863 876L871 885L880 896L889 906L898 916L907 930L915 950L921 975L925 999L929 1027L932 1061L935 1102L937 1149L939 1202L948 1225L964 1235L982 1250L1004 1270",
  "M833 719L844 724L855 730L863 738L869 747L874 757L876 769L875 783L873 797L871 813L869 828L868 841L870 853L874 863L880 872L889 881L898 889L907 897L916 907L924 921L932 943L937 969L941 994L945 1022L949 1056L952 1098L954 1145L956 1199L965 1221L981 1231L999 1245L1020 1264",
];

/** Область слоя реки в тех же координатах. */
const RIVER_BOX = "624 645 713 690";

export function BookScene({ label, className }: { label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // За пределами экрана движение останавливается, чтобы не тратить батарею
    const section = el.closest("section") ?? el;
    const seen = new IntersectionObserver(([entry]) => el.classList.toggle(css.paused, !entry.isIntersecting));
    seen.observe(el);

    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--px", ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
        el.style.setProperty("--py", ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
      });
    };
    const follows = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches;
    if (follows) section.addEventListener("pointermove", move, { passive: true });
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div ref={ref} role="img" aria-label={label} className={`${css.scene} ${className ?? ""}`}>
      {LAYERS.map(({ name, left, top, width, height, w, h, depth }) => (
        <div key={name} className={css.layer} style={{ left, top, width, height, "--depth": depth } as CSSProperties}>
          <picture className={`${css.enter} ${css[name]}`}>
            <source type="image/avif" srcSet={srcSet(name, w, "avif")} sizes={sizes(w)} />
            <img
              src={`/art/book/${name}-sm.webp`}
              srcSet={srcSet(name, w, "webp")}
              sizes={sizes(w)}
              width={w}
              height={h}
              alt=""
              decoding="async"
              fetchPriority={name === "book" || name === "mount" ? "high" : undefined}
            />
          </picture>
          {name === "river" && (
            <svg className={css.flow} viewBox={RIVER_BOX} aria-hidden="true">
              {FLOW.map((d) => (
                <path key={d} d={d} pathLength={200} />
              ))}
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}

function srcSet(name: string, w: number, type: string) {
  return `/art/book/${name}-sm.${type} ${Math.round(w * 0.6)}w, /art/book/${name}-lg.${type} ${w}w`;
}

/** Вся сцена занимает почти весь экран телефона и до 760 px на компьютере. */
function sizes(w: number) {
  const part = w / 1400;
  return `(min-width: 1024px) ${Math.round(part * 760)}px, ${Math.round(part * 100)}vw`;
}
