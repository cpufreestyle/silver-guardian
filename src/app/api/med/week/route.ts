import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getMedWeekProgress } from "@/lib/db/queries/med";

// 老人本人近 7 天服药达成（用于服药页自我激励小格子）
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const data = await getMedWeekProgress(auth.user.id);
  return NextResponse.json(data);
}
