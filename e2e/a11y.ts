/**
 * Проверки доступности из ТЗ, выполняются в браузере:
 * - контраст текста не ниже 4.5:1 (3:1 для крупного);
 * - кнопки и поля не меньше 44×44 px;
 * - текст не меньше 16 px.
 * Возвращает список нарушений (пустой — всё в порядке).
 */
export function collectA11yIssues(): string[] {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true })!;
  type C = { r: number; g: number; b: number; a: number };
  const parse = (c: string): C => {
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = "#000";
    cx.fillStyle = c;
    cx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const lum = ({ r, g, b }: C) => {
    const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (t: C, b: C): C => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const background = (el: Element): C | null => {
    const stack: C[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("url")) return null;
      const c = parse(cs.backgroundColor);
      if (c.a > 0) {
        stack.push(c);
        if (c.a >= 1) break;
      }
    }
    return stack.reduceRight<C>((acc, c) => blend(c, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !el.closest('[aria-hidden="true"], .sr-only');
  };
  const name = (el: Element) => `<${el.tagName.toLowerCase()}> «${((el as HTMLElement).innerText || "").trim().slice(0, 40)}»`;
  const issues: string[] = [];

  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < 16) issues.push(`текст ${size}px ${name(el)}`);
    let opacity = 1;
    for (let e: Element | null = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    if (opacity < 0.99) continue;
    const bg = background(el);
    if (!bg) continue;
    const fg0 = parse(cs.color);
    const fg = fg0.a < 1 ? blend(fg0, bg) : fg0;
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) issues.push(`контраст ${ratio.toFixed(2)} ${name(el)}`);
  }

  const controls = "button, a[class*='btn-'], input:not([type=hidden]), select, textarea, summary, [role=tab], nav a, header a";
  for (const el of document.querySelectorAll(controls)) {
    if (!visible(el)) continue;
    let target: Element = el;
    if (el.matches("input[type=checkbox], input[type=radio], input.sr-only")) target = el.closest("label") ?? el;
    const r = target.getBoundingClientRect();
    if (r.height < 43.5 || r.width < 43.5) issues.push(`размер ${Math.round(r.width)}×${Math.round(r.height)} ${name(el)}`);
  }
  return issues;
}
