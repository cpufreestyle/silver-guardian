import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  getElderGuardianContacts,
  setElderPhone,
} from "@/lib/db/queries/guardian";

// 老人端：读取已绑定家属的称呼与电话（用于一键拨打）
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const contacts = await getElderGuardianContacts(auth.user.id);
  return NextResponse.json(contacts);
}

// 老人端：设置自己的联系电话（写入所有绑定记录，供家属回拨）
export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  if (!phone) return NextResponse.json({ error: "请填写电话" }, { status: 400 });
  await setElderPhone(auth.user.id, phone);
  return NextResponse.json({ ok: true });
}
