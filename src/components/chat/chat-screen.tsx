"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { auth } from "@eazo/sdk";
import { getGuestId } from "@/lib/guest";
import { AppAIClientUnavailableError } from "@/lib/api/app-ai-request";
import { toast } from "sonner";
import {
  useSpeechRecognition,
  useSpeechSynthesis,
  speechErrorMessage,
} from "@/lib/hooks/use-speech";

interface Message { role: "user" | "assistant"; content: string }

const QUICK_PROMPTS = [
  "今天天气怎么样？",
  "帮我设置3点吃药提醒",
  "我头有点晕该怎么办",
  "给我讲个笑话",
];

interface Props {
  user: { name?: string | null };
}

export function ChatScreen({ user }: Props) {
  const { i18n } = useTranslation();
  const voiceLang = i18n.language?.startsWith("en") ? "en-US" : "zh-CN";
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: `你好！我是您的AI助手。${user.name ? `${user.name}，` : ""}有什么我可以帮您的吗？😊` },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [autoRead, setAutoRead] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { supported: micSupported, listening, start: startListening, stop: stopListening } =
    useSpeechRecognition(voiceLang);
  const { supported: ttsSupported, speaking, speak, cancel: cancelSpeak } =
    useSpeechSynthesis(voiceLang);
  // 自动朗读：记录已朗读过的助手消息索引，避免流式过程中重复
  const spokenRef = useRef<number>(-1);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    cancelSpeak();
    const userMsg: Message = { role: "user", content: text.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);

    const assistantMsg: Message = { role: "assistant", content: "" };
    setMessages((m) => [...m, assistantMsg]);

    try {
      const sessionHeader = await auth.getSessionHeader();
      const guestId = getGuestId();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionHeader ? { "x-eazo-session": sessionHeader } : {}),
          ...(guestId ? { "x-eazo-guest": guestId } : {}),
        },
        body: JSON.stringify({
          message: text.trim(),
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const delta = decoder.decode(value, { stream: true });
        if (!delta) continue;
        full += delta;
        setMessages((m) =>
          m.map((msg, idx) =>
            idx === m.length - 1
              ? { role: "assistant", content: msg.content + delta }
              : msg
          )
        );
      }
      // 流式结束后，若开启自动朗读则读出完整回复
      if (autoRead && ttsSupported && full.trim()) {
        speak(full.trim());
      }
    } catch (e) {
      if (e instanceof AppAIClientUnavailableError) {
        setMessages((m) => m.slice(0, -1));
      } else {
        setMessages((m) =>
          m.map((msg, idx) =>
            idx === m.length - 1
              ? { role: "assistant", content: "抱歉，我暂时无法回答，请稍后再试。" }
              : msg
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [loading, messages, autoRead, ttsSupported, speak, cancelSpeak]);

  const onMicClick = useCallback(() => {
    if (listening) { stopListening(); return; }
    cancelSpeak();
    startListening({
      onFinal: (text) => {
        setInput(text);
        // 识别完成后直接发送，减少老人操作步骤
        send(text);
      },
      onError: (reason) => toast.error(speechErrorMessage(reason)),
    });
  }, [listening, stopListening, startListening, cancelSpeak, send]);

  void spokenRef;

  return (
    <div className="flex flex-col h-[calc(100dvh-120px)]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[82%] px-4 py-3 rounded-2xl text-lg leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#E8302A] text-white rounded-br-sm"
                  : "sg-panel text-[#FBEAD2] rounded-bl-sm"
              }`}
            >
              {msg.content || (loading && i === messages.length - 1 ? (
                <span className="inline-flex gap-1">
                  <span className="animate-bounce delay-0">·</span>
                  <span className="animate-bounce delay-100">·</span>
                  <span className="animate-bounce delay-200">·</span>
                </span>
              ) : "")}
              {/* 朗读按钮：仅助手且有内容时显示 */}
              {msg.role === "assistant" && msg.content && ttsSupported && (
                <button
                  onClick={() => (speaking ? cancelSpeak() : speak(msg.content))}
                  className="mt-2 flex items-center gap-1.5 text-[#E8954A] text-base font-medium"
                >
                  <span className="text-xl">🔊</span>
                  {speaking ? "停止朗读" : "朗读"}
                </button>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Auto-read toggle */}
      {ttsSupported && (
        <div className="px-4 pb-1 flex items-center justify-end">
          <button
            onClick={() => setAutoRead((v) => !v)}
            aria-pressed={autoRead}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-base font-medium border ${
              autoRead
                ? "bg-[rgba(232,149,74,0.18)] border-[rgba(232,149,74,0.5)] text-[#E8954A]"
                : "bg-[rgba(251,234,210,0.06)] border-[rgba(251,234,210,0.2)] text-[rgba(251,234,210,0.6)]"
            }`}
          >
            <span className="text-lg">🔊</span>
            自动朗读回复：{autoRead ? "开" : "关"}
          </button>
        </div>
      )}

      {/* Quick prompts */}
      <div className="px-4 pb-2 flex gap-2 overflow-x-auto no-scrollbar">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            className="shrink-0 px-4 py-2 rounded-full text-base text-[#FBEAD2] border border-[rgba(251,234,210,0.25)] bg-[rgba(251,234,210,0.08)] whitespace-nowrap"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Big mic button for elders */}
      {micSupported && (
        <div className="px-4 pb-2">
          <button
            onClick={onMicClick}
            disabled={loading}
            className={`w-full h-20 rounded-3xl flex items-center justify-center gap-3 text-2xl font-bold transition-all disabled:opacity-50 ${
              listening
                ? "bg-[#E8302A] text-white animate-pulse shadow-[0_0_40px_rgba(232,48,42,0.6)]"
                : "bg-[rgba(232,48,42,0.9)] text-white shadow-[0_0_24px_rgba(232,48,42,0.4)]"
            }`}
          >
            <span className="text-4xl">🎙️</span>
            {listening ? "正在聆听…点我停止" : "点我说话"}
          </button>
        </div>
      )}

      {/* Input */}
      <div className="px-4 pb-3 flex gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="说点什么..."
          className="flex-1 h-14 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-lg outline-none focus:border-[rgba(232,48,42,0.6)]"
        />
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          className="h-14 w-14 rounded-2xl bg-[#E8302A] text-white text-2xl flex items-center justify-center disabled:opacity-40"
        >
          {loading ? <span className="animate-spin text-base">⏳</span> : "➤"}
        </button>
      </div>
    </div>
  );
}
