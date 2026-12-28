import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicRating } from "@/lib/queries/rating";

const query = z.object({ season: z.string().max(40).regex(/^[a-z0-9]+$/i) });

/** Публичный рейтинг выбранного года — для переключателя на главной. */
export async function GET(req: Request) {
  const parsed = query.safeParse({ season: new URL(req.url).searchParams.get("season") });
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const data = await getPublicRating(parsed.data.season);
  if (!data.season) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-cache" } });
}
