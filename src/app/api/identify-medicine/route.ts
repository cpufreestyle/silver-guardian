import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appAi } from "@/lib/eazo-ai-billing";
import { resolveModel } from "@/lib/ai-models";

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const formData = await req.formData();
  const file = formData.get("image") as File | null;
  if (!file) {
    return NextResponse.json({ error: "image required" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  const mimeType = file.type || "image/jpeg";

  const model = resolveModel("vision");

  const result = await appAi.chat({
    model,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64}` },
          },
          {
            type: "text",
            text: `请分析这张药盒或药品说明书图片，用简洁大白话告诉老人：
1. 这是什么药？（一句话）
2. 怎么吃？（剂量和时间）
3. 有什么注意事项？（不超过3条）
4. 有什么禁忌？
用简单易懂的语言，每条尽量不超过20字。`,
          },
        ],
      },
    ],
    max_tokens: 500,
  });

  const text = result.choices?.[0]?.message?.content ?? "无法识别，请重新拍照。";
  return NextResponse.json({ result: text });
}
