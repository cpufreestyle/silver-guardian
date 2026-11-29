import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getAlertsForGuardian, markAlertHandled } from "@/lib/db/queries/guardian";

// 家属端：拉取所绑定老人的告警流
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const alerts = await getAlertsForGuardian(auth.user.id);
  return NextResponse.json(alerts);
}

// 家属端：标记某条告警已处理
export async function PATCH(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const alertId = Number(body?.alertId);
  if (!alertId || Number.isNaN(alertId)) {
    return NextResponse.json({ error: "缺少 alertId" }, { status: 400 });
  }

  const ok = await markAlertHandled(auth.user.id, alertId);
  if (!ok) return NextResponse.json({ error: "无权处理该告警" }, { status: 403 });
  return NextResponse.json({ ok: true });
}
