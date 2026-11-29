import { NextRequest, NextResponse } from "next/server";
import { notifications, EazoNotificationPublishError } from "@eazo/sdk/server";
import { requireAuth } from "@/lib/auth";
import { createAlert, getElderGuardianIds, hasAlertTodayByTitle } from "@/lib/db/queries/guardian";

// 老人端：触发一条告警（SOS 或 心情低落），写入告警流并发送系统推送
export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const type = body?.type;
  if (type !== "sos" && type !== "low_mood" && type !== "missed_med") {
    return NextResponse.json(
      { error: "type 必须为 sos / low_mood / missed_med" },
      { status: 400 }
    );
  }

  const elderName =
    auth.user.name?.trim() || auth.user.email?.split("@")[0] || "长辈";

  const isSos = type === "sos";
  const isMissedMed = type === "missed_med";
  const medName =
    typeof body?.medName === "string" && body.medName.trim()
      ? body.medName.trim()
      : "药物";
  const title = isSos
    ? `🆘 ${elderName} 发出紧急求救`
    : isMissedMed
      ? `💊 ${elderName} 可能漏服「${medName}」`
      : `💛 ${elderName} 心情连续低落`;
  const defaultBody = isSos
    ? "请立即联系或前往查看，已附带位置信息。"
    : isMissedMed
      ? "到点后仍未确认服药，建议提醒 TA 按时吃药。"
      : "建议今晚打个电话关心一下。";
  const alertBody =
    typeof body?.body === "string" && body.body.trim() ? body.body.trim() : defaultBody;
  const location = typeof body?.location === "string" ? body.location : undefined;

  // 漏服提醒去重：今天同一条药已提醒过则直接返回
  if (isMissedMed && (await hasAlertTodayByTitle(auth.user.id, type, title))) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  // 1) 写入真实告警流（家属端会拉取到）
  const alert = await createAlert({
    elderUserId: auth.user.id,
    type,
    title,
    body: alertBody,
    location,
  });

  // 2) 查询是否已有绑定家属
  const guardianIds = await getElderGuardianIds(auth.user.id);

  // 3) 发送系统推送（订阅者会收到 Expo 系统推送）
  let delivered = 0;
  try {
    const result = await notifications.publish({
      title,
      body: alertBody,
      data: {
        source: "guardian-alert",
        alertType: type,
        alertId: alert.id,
        elderUserId: auth.user.id,
        elderName,
      },
    });
    delivered = result.delivered;
  } catch (err) {
    // 推送失败不阻断：告警已入库，家属端仍可拉取到
    if (err instanceof EazoNotificationPublishError) {
      console.error("[guardian/alert] push failed", err.code, err.message);
    } else {
      console.error("[guardian/alert] push unexpected error", err);
    }
  }

  return NextResponse.json({
    ok: true,
    alertId: alert.id,
    boundGuardians: guardianIds.length,
    pushDelivered: delivered,
  });
}
