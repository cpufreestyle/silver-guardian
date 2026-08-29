"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/** 只读浏览器能力检测：SSR 返回 false，客户端返回真实值，无 effect/hydration 抖动。 */
const noopSubscribe = () => () => {};
function useBrowserCapability(check: () => boolean): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => check(),
    () => false,
  );
}

/* ─── 语音识别（说话转文字，Web Speech API）───────────────────────────── */

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
};

/** 识别失败原因，供 UI 给出针对性提示。 */
export type SpeechErrorReason =
  | "unsupported"    // 浏览器不支持
  | "insecure"       // 非 HTTPS
  | "not-allowed"    // 用户拒绝或环境（iframe）未授权麦克风
  | "no-speech"      // 没听到说话
  | "audio-capture"  // 找不到麦克风设备
  | "network"        // 语音服务网络问题
  | "unknown";

const ERROR_MESSAGES: Record<SpeechErrorReason, string> = {
  unsupported: "当前浏览器不支持语音识别，请改用文字输入。",
  insecure: "语音需在安全连接(HTTPS)下使用。",
  "not-allowed": "麦克风未授权。请在浏览器地址栏允许麦克风权限；若在预览窗口中，请在新标签页打开后再试。",
  "no-speech": "没有听到声音，请靠近手机再说一次。",
  "audio-capture": "找不到麦克风设备，请检查设备后重试。",
  network: "语音服务连接失败，请检查网络后重试。",
  unknown: "语音识别出错了，请再试一次。",
};

export function speechErrorMessage(reason: SpeechErrorReason): string {
  return ERROR_MESSAGES[reason] ?? ERROR_MESSAGES.unknown;
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface StartOptions {
  onFinal: (text: string) => void;
  onError?: (reason: SpeechErrorReason) => void;
}

export function useSpeechRecognition(lang = "zh-CN") {
  const supported = useBrowserCapability(() => !!getRecognitionCtor());
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const optsRef = useRef<StartOptions | null>(null);
  const gotResultRef = useRef(false);

  useEffect(() => {
    return () => {
      try { recRef.current?.abort(); } catch { /* ignore */ }
    };
  }, []);

  const start = useCallback(
    async (opts: StartOptions) => {
      const Ctor = getRecognitionCtor();
      if (!Ctor) { opts.onError?.("unsupported"); return; }
      if (typeof window !== "undefined" && !window.isSecureContext) {
        opts.onError?.("insecure");
        return;
      }
      optsRef.current = opts;
      gotResultRef.current = false;

      // 先显式请求麦克风权限，能更早、更明确地暴露"未授权/无设备"问题
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          // 立即释放，交给识别引擎接管
          stream.getTracks().forEach((t) => t.stop());
        }
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name === "NotAllowedError" || name === "SecurityError") {
          opts.onError?.("not-allowed");
        } else if (name === "NotFoundError") {
          opts.onError?.("audio-capture");
        } else {
          opts.onError?.("not-allowed");
        }
        return;
      }

      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (e: unknown) => {
        const evt = e as { results: ArrayLike<ArrayLike<{ transcript: string }>> };
        let text = "";
        for (let i = 0; i < evt.results.length; i++) {
          text += evt.results[i][0]?.transcript ?? "";
        }
        if (text.trim()) {
          gotResultRef.current = true;
          optsRef.current?.onFinal(text.trim());
        }
      };
      rec.onerror = (e: unknown) => {
        setListening(false);
        const code = (e as { error?: string })?.error;
        const reason: SpeechErrorReason =
          code === "not-allowed" || code === "service-not-allowed"
            ? "not-allowed"
            : code === "no-speech"
              ? "no-speech"
              : code === "audio-capture"
                ? "audio-capture"
                : code === "network"
                  ? "network"
                  : "unknown";
        // aborted 是主动停止，不算错误
        if (code !== "aborted") optsRef.current?.onError?.(reason);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
        opts.onError?.("unknown");
      }
    },
    [lang]
  );

  const stop = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    setListening(false);
  }, []);

  return { supported, listening, start, stop };
}

/* ─── 语音朗读（TTS，SpeechSynthesis）─────────────────────────────────── */

export function useSpeechSynthesis(lang = "zh-CN") {
  const supported = useBrowserCapability(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = 0.95; // 略慢，便于老人听清
      u.pitch = 1;
      // 尽量选中文语音
      const voices = synth.getVoices();
      const match = voices.find((v) => v.lang?.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
      if (match) u.voice = match;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      synth.speak(u);
    },
    [lang]
  );

  const cancel = useCallback(() => {
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    setSpeaking(false);
  }, []);

  return { supported, speaking, speak, cancel };
}
