"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { triggerAlert } from "@/lib/api";

const HOLD_MS = 3000;

function getLocation(): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(undefined);
      return;
    }
    const timeout = setTimeout(() => resolve(undefined), 2500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timeout);
        resolve(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        clearTimeout(timeout);
        resolve(undefined);
      },
      { timeout: 2500, maximumAge: 60000 }
    );
  });
}

export function SosButton() {
  const [phase, setPhase] = useState<"idle" | "holding" | "fired">("idle");
  const [countdown, setCountdown] = useState(3);
  const [resultMsg, setResultMsg] = useState("✅ 已通知家属");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);

  function clearTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }

  async function fireAlert() {
    setPhase("fired");
    setResultMsg("正在通知家属...");
    try {
      const location = await getLocation();
      const res = await triggerAlert({ type: "sos", location });
      const msg =
        res.boundGuardians > 0
          ? `✅ 已通知 ${res.boundGuardians} 位家属，请保持镇定`
          : "⚠️ 求救已记录，但还没有家属绑定";
      setResultMsg(msg);
      toast.success(msg, { duration: 6000 });
    } catch {
      setResultMsg("⚠️ 发送失败，请重试或直接拨打急救电话");
      toast.error("发送失败，请重试");
    }
  }

  function onHoldStart() {
    if (phase === "fired") return;
    startRef.current = Date.now();
    setPhase("holding");
    setCountdown(3);
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const remaining = Math.max(0, 3 - Math.floor(elapsed / 1000));
      setCountdown(remaining);
      if (elapsed >= HOLD_MS) {
        clearTimer();
        void fireAlert();
      }
    }, 100);
  }

  function onHoldEnd() {
    if (phase === "holding") {
      clearTimer();
      setPhase("idle");
      setCountdown(3);
    }
  }

  useEffect(() => () => clearTimer(), []);

  const isHolding = phase === "holding";
  const isFired = phase === "fired";

  return (
    <div className="flex flex-col items-center gap-4 z-10">
      <button
        className="relative rounded-full text-white font-extrabold select-none touch-none cursor-pointer"
        style={{
          width: "clamp(160px,44vw,210px)",
          aspectRatio: "1",
          border: 0,
          background:
            "radial-gradient(circle at 45% 38%, #ff7668 0%, #E8302A 34%, #A91913 72%, #64120B 100%)",
          boxShadow: isFired
            ? "0 0 80px rgba(232,48,42,0.9), 0 0 200px rgba(232,48,42,0.6)"
            : "0 0 44px rgba(232,48,42,0.58), 0 0 120px rgba(232,48,42,0.42), inset 0 -18px 40px rgba(70,9,5,0.34)",
          fontSize: "clamp(40px,12vw,60px)",
          letterSpacing: "-0.06em",
          transform: isHolding ? "scale(0.95)" : "scale(1)",
          transition: "transform 0.15s ease, box-shadow 0.2s ease",
          animation: isFired ? "none" : "sg-pulse-glow 3s ease-in-out infinite",
        }}
        onPointerDown={onHoldStart}
        onPointerUp={onHoldEnd}
        onPointerCancel={onHoldEnd}
        onPointerLeave={onHoldEnd}
        aria-label="按住三秒紧急呼救"
        aria-pressed={isFired}
      >
        {/* Rings */}
        {!isFired && (
          <>
            <span
              aria-hidden
              className="absolute rounded-full border border-[rgba(251,234,210,0.14)] pointer-events-none"
              style={{ inset: -20, animation: "sg-ring 3.8s ease-out infinite" }}
            />
            <span
              aria-hidden
              className="absolute rounded-full border border-[rgba(232,149,74,0.13)] pointer-events-none"
              style={{ inset: -42, animation: "sg-ring 3.8s ease-out infinite", animationDelay: "1.35s" }}
            />
          </>
        )}
        <span className="flex flex-col items-center pointer-events-none">
          <span>SOS</span>
          <span className="text-sm font-semibold tracking-wide -mt-1">
            {isFired ? "已发送" : isHolding ? `${countdown}秒` : "3秒"}
          </span>
        </span>
      </button>

      <p className="text-[rgba(251,234,210,0.82)] text-lg text-center min-h-7">
        {isFired
          ? resultMsg
          : isHolding
          ? "正在确认呼救..."
          : "按住 3 秒呼救"}
      </p>

      {isFired && (
        <button
          onClick={() => { setPhase("idle"); setCountdown(3); }}
          className="text-[rgba(251,234,210,0.5)] text-sm underline"
        >
          取消 / 重置
        </button>
      )}
    </div>
  );
}
