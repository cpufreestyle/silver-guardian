import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  listMedReminders,
  createMedReminder,
  deactivateMedReminder,
} from "@/lib/db/queries/med";

// 服药提醒列表
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const rows = await listMedReminders(auth.user.id);
  return NextResponse.json(rows);
}

// 新增服药提醒
export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const medName = typeof body?.medName === "string" ? body.medName.trim() : "";
  const time = typeof body?.time === "string" ? body.time.trim() : "";
  if (!medName || !/^\d{2}:\d{2}$/.test(time)) {
    return NextResponse.json({ error: "请填写药名和时间" }, { status: 400 });
  }
  const row = await createMedReminder({
    userId: auth.user.id,
    medName,
    time,
    dosage: typeof body?.dosage === "string" ? body.dosage : undefined,
  });
  return NextResponse.json(row, { status: 201 });
}

// 删除（停用）服药提醒
export async function DELETE(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });
  const ok = await deactivateMedReminder(auth.user.id, id);
  if (!ok) return NextResponse.json({ error: "无权删除" }, { status: 403 });
  return NextResponse.json({ ok: true });
}
