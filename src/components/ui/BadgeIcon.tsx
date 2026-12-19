const PATHS: Record<string, string> = {
  step: "M7 20c-1.7 0-3-1.6-3-3.5S5.3 12 7 12s2.5 2 2.5 4S8.7 20 7 20ZM16 13c-1.7 0-2.5-2-2.5-4S14.3 4 16 4s3 1.6 3 3.5S17.7 13 16 13Z",
  star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z",
  bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z",
  medal: "M8 3h8l-2 6h-4L8 3Zm4 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
};

/** Значок команды: шестиугольная плашка с пиктограммой. Неполученный — контурный. */
export function BadgeIcon({ icon, earned = true, size = 56 }: { icon: string; earned?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
      <path
        d="M24 2.5 42.6 13.2v21.6L24 45.5 5.4 34.8V13.2L24 2.5Z"
        fill={earned ? "var(--jmp-accent)" : "transparent"}
        stroke={earned ? "var(--jmp-ink)" : "var(--jmp-muted)"}
        strokeWidth="2"
        strokeDasharray={earned ? undefined : "4 3"}
      />
      <g transform="translate(12 12)">
        <path
          d={PATHS[icon] ?? PATHS.medal}
          fill={earned ? "var(--jmp-ink)" : "none"}
          stroke={earned ? "none" : "var(--jmp-muted)"}
          strokeWidth="1.6"
          strokeLinejoin="round"
          fillRule="evenodd"
        />
      </g>
    </svg>
  );
}
