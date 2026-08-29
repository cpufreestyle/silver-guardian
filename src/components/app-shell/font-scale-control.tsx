"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

type Scale = "normal" | "large" | "xlarge";
const KEY = "sg-fontscale";
const SCALES: Scale[] = ["normal", "large", "xlarge"];

function apply(scale: Scale) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fontscale", scale);
  }
}

// 轻量外部 store：以 localStorage 为真源，避免 effect 内 setState
const listeners = new Set<() => void>();
function readScale(): Scale {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "normal" || v === "large" || v === "xlarge") return v;
  } catch { /* ignore */ }
  return "large";
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function setScaleGlobal(s: Scale) {
  try { localStorage.setItem(KEY, s); } catch { /* ignore */ }
  apply(s);
  listeners.forEach((l) => l());
}

/** 适老化字号缩放开关：标准 / 大字 / 特大，默认大字，本地持久化。 */
export function FontScaleControl() {
  const { t } = useTranslation();
  // SSR 返回默认 large，客户端读取本地偏好，无 hydration 抖动
  const scale = useSyncExternalStore(subscribe, readScale, () => "large" as Scale);

  // 挂载后把本地偏好同步到 <html data-fontscale>（仅写 DOM 属性，不触发 setState）
  useEffect(() => {
    apply(readScale());
  }, []);

  const choose = useCallback((s: Scale) => {
    setScaleGlobal(s);
  }, []);

  return (
    <div className="sg-panel p-4 space-y-3">
      <div>
        <p className="font-heading text-xl text-[#FBEAD2]">🔠 {t("app.fontScale.label")}</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm mt-1">{t("app.fontScale.hint")}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {SCALES.map((s, i) => {
          const active = scale === s;
          return (
            <button
              key={s}
              onClick={() => choose(s)}
              aria-pressed={active}
              className={`h-14 rounded-2xl font-bold transition-all flex items-center justify-center ${
                active
                  ? "bg-[#E8302A] text-white shadow-[0_0_20px_rgba(232,48,42,0.4)]"
                  : "bg-[rgba(251,234,210,0.10)] text-[rgba(251,234,210,0.75)] border border-[rgba(251,234,210,0.18)]"
              }`}
              style={{ fontSize: i === 0 ? "1rem" : i === 1 ? "1.25rem" : "1.5rem" }}
            >
              {t(`app.fontScale.${s}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
