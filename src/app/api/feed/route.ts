import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicFeed } from "@/lib/queries/public";

const query = z.object({ cursor: z.string().max(40).regex(/^[a-z0-9]+$/i).nullable() });

export async function GET(req: Request) {
  const parsed = query.safeParse({ cursor: new URL(req.url).searchParams.get("cursor") });
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const data = await getPublicFeed(parsed.data.cursor, 6);
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
