import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getGuardianDashboard } from "@/lib/db/queries/guardian";

// 家属端：绑定老人的心情/血压看板数据
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await getGuardianDashboard(auth.user.id);
  return NextResponse.json(data);
}
