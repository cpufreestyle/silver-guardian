import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { bindGuardianByCode, getGuardianElders } from "@/lib/db/queries/guardian";

// 家属端：查询自己已绑定的老人
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const elders = await getGuardianElders(auth.user.id);
  return NextResponse.json(elders);
}

// 家属端：用绑定码绑定一位老人
export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body?.code || typeof body.code !== "string") {
    return NextResponse.json({ error: "缺少绑定码" }, { status: 400 });
  }

  const result = await bindGuardianByCode(
    auth.user.id,
    body.code,
    typeof body.label === "string" ? body.label : undefined,
    typeof body.phone === "string" ? body.phone : undefined
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }
  return NextResponse.json({ ok: true, elderUserId: result.elderUserId });
}
