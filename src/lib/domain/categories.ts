/** Иконки, которые администратор может назначить категории. Рисунки — components/ui/CategoryIcon.tsx. */
export const CATEGORY_ICONS = ["leaf", "run", "book", "hands", "camera", "yurt"] as const;
export type CategoryIconName = (typeof CATEGORY_ICONS)[number];
