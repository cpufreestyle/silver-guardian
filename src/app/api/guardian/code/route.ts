import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getOrCreateElderLink } from "@/lib/db/queries/guardian";

// 老人端：获取/生成自己的绑定码，并列出已绑定家属
export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await getOrCreateElderLink(auth.user.id);
  return NextResponse.json(data);
}
