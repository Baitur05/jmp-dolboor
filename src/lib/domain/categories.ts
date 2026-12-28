/** Иконки, которые администратор может назначить категории. Рисунки — components/ui/CategoryIcon.tsx. */
export const CATEGORY_ICONS = [
  "leaf", "run", "book", "hands", "camera", "yurt",
  "heart", "star", "trophy", "bulb", "music", "palette", "code", "globe", "shield",
] as const;
export type CategoryIconName = (typeof CATEGORY_ICONS)[number];
