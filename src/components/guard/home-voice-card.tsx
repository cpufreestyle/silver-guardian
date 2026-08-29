"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { auth } from "@eazo/sdk";
import { getGuestId } from "@/lib/guest";
import { toast } from "sonner";
import {
  useSpeechRecognition,
  useSpeechSynthesis,
  speechErrorMessage,
} from "@/lib/hooks/use-speech";
import { detectSosIntent } from "@/lib/sos-keywords";
import { triggerAlert } from "@/lib/api";

const SOS_COUNTDOWN = 5;

function getLocation(): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(undefined);
      return;
    }
    const timeout = setTimeout(() => resolve(undefined), 2500);
    navigator.geolocation.getCurrentPosition(
      (pos) => { clearTimeout(timeout); resolve(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`); },
      () => { clearTimeout(timeout); resolve(undefined); },
      { timeout: 2500, maximumAge: 60000 }
    );
  });
}

/**
 * 首页常驻语音快捷入口：
 * - 说出「救命/不舒服/摔倒」等求救词 → 进入可取消倒计时后自动 SOS 通知家属；
 * - 其它内容 → 当作提问发给 AI，回复自动朗读。
 */
export function HomeVoiceCard() {
  const { i18n } = useTranslation();
  const voiceLang = i18n.language?.startsWith("en") ? "en-US" : "zh-CN";

  const { supported: micSupported, listening, start, stop } =
    useSpeechRecognition(voiceLang);
  const { supported: ttsSupported, speaking, speak, cancel } =
    useSpeechSynthesis(voiceLang);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  // SOS 求救状态：pending=倒计时中，sending=发送中，done=已发送
  const [sos, setSos] = useState<"idle" | "pending" | "sending" | "done">("idle");
  const [sosText, setSosText] = useState("");
  const [countdown, setCountdown] = useState(SOS_COUNTDOWN);
  const [sosResult, setSosResult] = useState("");
  const sosTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearSosTimer = useCallback(() => {
    if (sosTimerRef.current) { clearInterval(sosTimerRef.current); sosTimerRef.current = null; }
  }, []);

  useEffect(() => () => clearSosTimer(), [clearSosTimer]);

  const fireSos = useCallback(async (heardText: string) => {
    clearSosTimer();
    setSos("sending");
    cancel();
    try {
      const location = await getLocation();
      const res = await triggerAlert({
        type: "sos",
        body: heardText ? `语音求救：“${heardText}”` : undefined,
        location,
      });
      const msg = res.boundGuardians > 0
        ? `✅ 已通知 ${res.boundGuardians} 位家属，请保持镇定`
        : "⚠️ 求救已记录，但还没有家属绑定";
      setSosResult(msg);
      setSos("done");
      toast.success(msg, { duration: 8000 });
    } catch {
      setSosResult("⚠️ 发送失败，请重试或直接拨打急救电话");
      setSos("done");
      toast.error("求救发送失败，请重试");
    }
  }, [cancel, clearSosTimer]);

  const beginSosCountdown = useCallback((heardText: string) => {
    setSosText(heardText);
    setSos("pending");
    setCountdown(SOS_COUNTDOWN);
    // 提示音/朗读，提醒老人正在求救
    if (ttsSupported) speak("检测到求救，正在通知家属，如果误触请点取消");
    const startTs = Date.now();
    clearSosTimer();
    sosTimerRef.current = setInterval(() => {
      const remaining = Math.max(0, SOS_COUNTDOWN - Math.floor((Date.now() - startTs) / 1000));
      setCountdown(remaining);
      if (remaining <= 0) { void fireSos(heardText); }
    }, 200);
  }, [ttsSupported, speak, clearSosTimer, fireSos]);

  const cancelSos = useCallback(() => {
    clearSosTimer();
    cancel();
    setSos("idle");
    toast("已取消求救");
  }, [clearSosTimer, cancel]);

  const ask = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setQuestion(text.trim());
    setAnswer("");
    setLoading(true);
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
        body: JSON.stringify({ message: text.trim(), history: [] }),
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
        setAnswer((prev) => prev + delta);
      }
      if (ttsSupported && full.trim()) speak(full.trim());
    } catch {
      setAnswer("抱歉，我暂时无法回答，请稍后再试。");
    } finally {
      setLoading(false);
    }
  }, [ttsSupported, speak]);

  // 识别到文本后：先判断是否求救，否则当提问
  const handleHeard = useCallback((text: string) => {
    if (detectSosIntent(text)) {
      beginSosCountdown(text);
    } else {
      ask(text);
    }
  }, [beginSosCountdown, ask]);

  const onMic = useCallback(() => {
    if (listening) { stop(); return; }
    cancel();
    start({
      onFinal: handleHeard,
      onError: (reason) => toast.error(speechErrorMessage(reason)),
    });
  }, [listening, stop, cancel, start, handleHeard]);

  // 浏览器不支持语音识别时不渲染该卡片（打字入口在「对话」页照常可用）
  if (!micSupported) return null;

  const sosActive = sos === "pending" || sos === "sending";

  return (
    <div className="sg-panel p-4 space-y-3">
      <p className="font-heading text-xl text-[#FBEAD2]">🎙️ 有事直接说</p>
      <p className="text-[rgba(251,234,210,0.6)] text-sm -mt-1">
        提问或聊天都行；说「救命 / 不舒服 / 摔倒了」会自动向家属求救。
      </p>

      {/* SOS 倒计时/结果横幅 */}
      {sosActive && (
        <div className="rounded-2xl bg-[rgba(232,48,42,0.18)] border-2 border-[#E8302A] p-4 space-y-3 animate-pulse">
          <p className="text-[#FBEAD2] text-xl font-bold text-center">
            🆘 {sos === "sending" ? "正在通知家属…" : `${countdown} 秒后向家属求救`}
          </p>
          {sosText && (
            <p className="text-[rgba(251,234,210,0.7)] text-sm text-center">听到：“{sosText}”</p>
          )}
          {sos === "pending" && (
            <button
              onClick={cancelSos}
              className="w-full h-14 rounded-2xl bg-white text-[#A91913] text-xl font-bold"
            >
              我没事，取消求救
            </button>
          )}
        </div>
      )}

      {sos === "done" && (
        <div className="rounded-2xl bg-[rgba(232,48,42,0.12)] border border-[rgba(232,48,42,0.4)] p-3">
          <p className="text-[#FBEAD2] text-lg font-medium">{sosResult}</p>
          <button
            onClick={() => setSos("idle")}
            className="mt-2 text-[rgba(251,234,210,0.5)] text-sm underline"
          >
            知道了
          </button>
        </div>
      )}

      <button
        onClick={onMic}
        disabled={loading || sosActive}
        className={`w-full h-20 rounded-3xl flex items-center justify-center gap-3 text-2xl font-bold transition-all disabled:opacity-50 ${
          listening
            ? "bg-[#E8302A] text-white animate-pulse shadow-[0_0_40px_rgba(232,48,42,0.6)]"
            : "bg-[rgba(232,48,42,0.9)] text-white shadow-[0_0_24px_rgba(232,48,42,0.4)]"
        }`}
      >
        <span className="text-4xl">🎙️</span>
        {listening ? "正在聆听…点我停止" : loading ? "正在回答…" : "点我说话"}
      </button>

      {question && sos === "idle" && (
        <div className="rounded-2xl bg-[rgba(251,234,210,0.06)] p-3">
          <p className="text-[rgba(251,234,210,0.55)] text-sm">您问：</p>
          <p className="text-[#FBEAD2] text-lg">{question}</p>
        </div>
      )}

      {(answer || loading) && sos === "idle" && (
        <div className="rounded-2xl bg-[rgba(232,149,74,0.10)] border border-[rgba(232,149,74,0.25)] p-3">
          <p className="text-[rgba(251,234,210,0.55)] text-sm mb-1">AI 回答：</p>
          <p className="text-[#FBEAD2] text-lg leading-relaxed whitespace-pre-wrap">
            {answer || (loading ? "…" : "")}
          </p>
          {answer && ttsSupported && (
            <button
              onClick={() => (speaking ? cancel() : speak(answer))}
              className="mt-2 flex items-center gap-1.5 text-[#E8954A] text-base font-medium"
            >
              <span className="text-xl">🔊</span>
              {speaking ? "停止朗读" : "再读一遍"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
