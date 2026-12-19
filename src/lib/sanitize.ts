/**
 * Санитизация пользовательского текста. Текст всегда выводится как текст (React экранирует),
 * HTML мы не рендерим; здесь убираем управляющие символы, теги и лишние пробелы.
 */
export function cleanText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Разрешаем только http(s)-ссылки (видео): никаких javascript: и data:. */
export function cleanUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  try {
    const u = new URL(input.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
