import Image from "next/image";

const PALETTE = ["#1b4a72", "#1d4b3b", "#5b3a7a", "#7a3b2e", "#2f5d62", "#6a5a1f"];

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h;
}

/** Логотип команды или монограмма, если логотипа нет. */
export function TeamMark({ name, logoUrl, size = 40 }: { name: string; logoUrl: string | null; size?: number }) {
  if (logoUrl) {
    return (
      <Image src={logoUrl} alt="" width={size} height={size} className="shrink-0 rounded-xl bg-surface object-cover" style={{ width: size, height: size }} />
    );
  }
  const initials = name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-xl font-extrabold tracking-tight text-white"
      style={{ width: size, height: size, background: PALETTE[hash(name) % PALETTE.length], fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}
