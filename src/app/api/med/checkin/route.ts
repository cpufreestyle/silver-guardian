import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkinMedReminder } from "@/lib/db/queries/med";

// 今日服药打卡确认
export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });
  const ok = await checkinMedReminder(auth.user.id, id);
  if (!ok) return NextResponse.json({ error: "无权操作" }, { status: 403 });
  return NextResponse.json({ ok: true });
}
