/** Контраст по WCAG 2.x между двумя цветами #rrggbb. */
function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** На плашках категорий белый текст — фон должен давать контраст не меньше 4.5:1. */
export const MIN_CONTRAST = 4.5;
export function readableWithWhite(hex: string): boolean {
  return contrastRatio(hex, "#ffffff") >= MIN_CONTRAST;
}
