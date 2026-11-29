import { NextRequest, NextResponse } from "next/server";
import { notifications, EazoNotificationPublishError } from "@eazo/sdk/server";
import { requireAuth } from "@/lib/auth";
import { ensureGuestUser } from "@/lib/db/queries/users";
import { db } from "@/lib/db/client";
import { healthRecords } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { evaluateHealth } from "@/lib/health-thresholds";
import { createAlert, getElderGuardianIds } from "@/lib/db/queries/guardian";

const TYPE_LABEL: Record<string, string> = {
  blood_pressure: "血压",
  blood_sugar: "血糖",
  weight: "体重",
};

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "blood_pressure";

  const records = await db
    .select()
    .from(healthRecords)
    .where(eq(healthRecords.userId, auth.user.id))
    .orderBy(desc(healthRecords.recordedAt))
    .limit(30);

  const filtered = type === "all" ? records : records.filter((r) => r.type === type);
  return NextResponse.json(filtered);
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  await ensureGuestUser(auth.user.id);

  const body = await req.json().catch(() => null);
  if (!body?.type || body?.value1 == null) {
    return NextResponse.json({ error: "type and value1 required" }, { status: 400 });
  }

  const [record] = await db
    .insert(healthRecords)
    .values({
      userId: auth.user.id,
      type: body.type,
      value1: String(body.value1),
      value2: body.value2 != null ? String(body.value2) : null,
      note: body.note || null,
    })
    .returning();

  // 数值预警：超标/过低时写入告警并推送已绑定家属
  const warning = evaluateHealth(
    body.type,
    Number(body.value1),
    body.value2 != null ? Number(body.value2) : null
  );

  if (warning.level === "warning") {
    const elderName =
      auth.user.name?.trim() || auth.user.email?.split("@")[0] || "长辈";
    const label = TYPE_LABEL[body.type] || "健康数据";
    const reading =
      body.value2 != null ? `${body.value1}/${body.value2}` : `${body.value1}`;
    const title = `📈 ${elderName} ${label}异常（${reading}）`;

    try {
      await createAlert({
        elderUserId: auth.user.id,
        type: "health_warning",
        title,
        body: warning.message,
      });
      const guardianIds = await getElderGuardianIds(auth.user.id);
      if (guardianIds.length > 0) {
        await notifications.publish({
          title,
          body: warning.message,
          data: {
            source: "guardian-alert",
            alertType: "health_warning",
            elderUserId: auth.user.id,
            elderName,
          },
        });
      }
    } catch (err) {
      // 预警推送失败不阻断记录保存
      if (err instanceof EazoNotificationPublishError) {
        console.error("[health] warning push failed", err.code, err.message);
      } else {
        console.error("[health] warning alert error", err);
      }
    }
  }

  return NextResponse.json({ ...record, warning }, { status: 201 });
}
