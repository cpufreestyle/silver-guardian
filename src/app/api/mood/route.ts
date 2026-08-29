import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { ensureGuestUser } from "@/lib/db/queries/users";
import { db } from "@/lib/db/client";
import { moodEntries } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const entries = await db
    .select()
    .from(moodEntries)
    .where(eq(moodEntries.userId, auth.user.id))
    .orderBy(desc(moodEntries.recordedAt))
    .limit(30);

  return NextResponse.json(entries);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  await ensureGuestUser(auth.user.id);

  const body = await req.json().catch(() => null);
  if (!body?.mood || body.mood < 1 || body.mood > 6) {
    return NextResponse.json({ error: "mood 1-6 required" }, { status: 400 });
  }

  const [entry] = await db
    .insert(moodEntries)
    .values({
      userId: auth.user.id,
      mood: body.mood,
      content: body.content || null,
    })
    .returning();

  return NextResponse.json(entry, { status: 201 });
}
