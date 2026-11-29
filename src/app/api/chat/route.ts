import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appAi } from "@/lib/eazo-ai-billing";
import { resolveModel } from "@/lib/ai-models";

const SYSTEM_PROMPT = `你是"银发守护"AI助手，专门服务60岁以上的老年用户。
规则：
1. 用简洁温暖的语气说话，句子短，字数少
2. 避免复杂术语，多用大白话
3. 遇到健康紧急问题（头晕、胸痛、摔倒），立即建议按SOS或拨打急救电话
4. 不提供具体药物剂量建议，遇到用药问题建议咨询医生
5. 语言永远是中文`;

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body?.message) {
    return NextResponse.json({ error: "message required" }, { status: 400 });
  }

  const { message, history = [] } = body as {
    message: string;
    history: { role: "user" | "assistant"; content: string }[];
  };

  const model = resolveModel("text");

  const stream = await appAi.chat({
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.slice(-8),
      { role: "user", content: message },
    ],
    stream: true,
    max_tokens: 400,
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content ?? "";
          if (delta) controller.enqueue(encoder.encode(delta));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
