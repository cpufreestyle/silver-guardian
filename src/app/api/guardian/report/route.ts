import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getGuardianWeeklyReport } from "@/lib/db/queries/guardian";

// 家属端「健康周报」：绑定老人近 7 天血压/血糖/心情/今日服药依从汇总
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await getGuardianWeeklyReport(auth.user.id);
  return NextResponse.json(data);
}
