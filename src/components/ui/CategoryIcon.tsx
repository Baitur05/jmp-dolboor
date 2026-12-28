import { CATEGORY_ICONS } from "@/lib/domain/categories";

/**
 * Иконка категории. Рисунки — public/art/categories/<имя>.svg (белый и белый 45 %).
 * Файл служит маской, цвет берётся у текста: белый на цветной плитке, тёмный в выборе иконки.
 */
export function CategoryIcon({ icon, className = "h-7 w-7" }: { icon: string; className?: string }) {
  const name = (CATEGORY_ICONS as readonly string[]).includes(icon) ? icon : "leaf";
  const url = `url("/art/categories/${name}.svg")`;
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ maskImage: url, WebkitMaskImage: url, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center", WebkitMaskPosition: "center" }}
    />
  );
}
