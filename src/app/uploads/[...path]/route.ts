import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Локальное хранилище (STORAGE_DRIVER=local): `next start` отдаёт из public/ только файлы,
 * которые были на момент сборки. Фото, загруженные позже, отдаёт этот обработчик.
 * В продакшене (R2) не используется — там фото идут с R2_PUBLIC_URL.
 */
const ROOT = path.join(process.cwd(), "public", "uploads");
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

export async function GET(_req: Request, ctx: RouteContext<"/uploads/[...path]">) {
  const { path: parts } = await ctx.params;
  if (process.env.STORAGE_DRIVER && process.env.STORAGE_DRIVER !== "local") return new Response(null, { status: 404 });
  // Только простые имена: без «..», скрытых файлов и разделителей
  if (!parts.every((p) => /^[\w-]+(\.[\w]+)?$/.test(p))) return new Response(null, { status: 404 });
  const type = TYPES[path.extname(parts[parts.length - 1]).toLowerCase()];
  if (!type) return new Response(null, { status: 404 });
  const file = path.join(ROOT, ...parts);
  if (!file.startsWith(ROOT + path.sep)) return new Response(null, { status: 404 });
  try {
    const body = await readFile(file);
    return new Response(new Uint8Array(body), {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
