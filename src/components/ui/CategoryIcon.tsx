const PATHS: Record<string, string> = {
  leaf: "M5 19c8 0 14-6 14-14-8 0-14 6-14 14Zm0 0 7-7",
  run: "M13 4a2 2 0 1 0 0 .1M7 21l3-6 3 2v4M10 15l1-5 4 2 3-1M11 10 8 11l-2 3",
  book: "M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5Zm0 15a2 2 0 0 0 2 2h13",
  hands: "M7 11V6a1.5 1.5 0 0 1 3 0v4M10 9V4.5a1.5 1.5 0 0 1 3 0V9m0 0V6a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7-6 7s-6-2-7-5l-1.5-3a1.5 1.5 0 0 1 2.6-1.4L7 11",
  camera: "M4 8h3l2-3h6l2 3h3v11H4V8Zm8 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  yurt: "M3 13 12 5l9 8M5 12v8h14v-8M10 20v-5h4v5",
};

export function CategoryIcon({ icon, className = "h-5 w-5" }: { icon: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[icon] ?? PATHS.leaf} />
    </svg>
  );
}
