import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { canManageTeam, canSubmitReport } from "@/lib/permissions";
import { AuthError, requireRole } from "@/lib/session";
import { cleanupUploads, registerUpload } from "@/lib/services/uploads";
import { storage } from "@/lib/storage";
import { MAX_PHOTO_BYTES, sha256Hex, signUpload, sniffImage } from "@/lib/uploads";

/** Проверка Origin — защита от CSRF для route handler (server actions Next проверяет сам). */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let actor;
  try {
    actor = await requireRole("MEMBER", "CAPTAIN");
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.code }, { status: e.code === "FORBIDDEN" ? 403 : 401 });
    throw e;
  }
  const team = actor.teamId
    ? await db.team.findUnique({ where: { id: actor.teamId }, include: { school: { select: { districtId: true } } } })
    : null;
  // kind=logo — логотип команды (только капитан), иначе — фото отчёта
  const kind = new URL(req.url).searchParams.get("kind") === "logo" ? "logo" : "submission";
  const allowed =
    team &&
    (kind === "logo" ? canManageTeam(actor, team) : canSubmitReport(actor, { ...team, districtId: team.school.districtId }));
  if (!team || !allowed) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_PHOTO_BYTES + 64 * 1024) return NextResponse.json({ error: "too_large" }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return NextResponse.json({ error: "bad_type" }, { status: 415 });

  const sha256 = sha256Hex(bytes);
  const key = `${kind === "logo" ? "logos" : "submissions"}/${team.id.toLowerCase()}/${sha256}.${type.ext}`;
  if (!(await registerUpload(db, team.id, key))) return NextResponse.json({ error: "daily_limit" }, { status: 429 });
  const { url } = await storage().put(key, bytes, type.mime);
  // Уборка брошенных загрузок — после ответа, чтобы не задерживать пользователя
  after(() => cleanupUploads(db, storage()).catch((e) => console.error("uploads cleanup", e)));
  const uploaded = { key, url, sha256, size: bytes.length };
  return NextResponse.json({ ...uploaded, token: signUpload(uploaded, actor.id) });
}
