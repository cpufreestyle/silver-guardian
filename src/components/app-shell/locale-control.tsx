"use client";

import { useTranslation } from "react-i18next";
import { changeLocale } from "@/i18n";

/** Compact warm-themed language toggle for the Silver Guardian chrome. */
export function LocaleControl() {
  const { i18n } = useTranslation();
  const resolved = i18n.language?.startsWith("zh") ? "zh-CN" : "en-US";

  function toggle() {
    const next = resolved === "zh-CN" ? "en-US" : "zh-CN";
    void changeLocale(next);
  }

  return (
    <button
      onClick={toggle}
      className="shrink-0 px-3 h-8 rounded-full text-xs font-medium text-[rgba(251,234,210,0.8)] border border-[rgba(251,234,210,0.25)] bg-[rgba(251,234,210,0.08)]"
      aria-label={resolved === "zh-CN" ? "切换语言" : "Switch language"}
    >
      {resolved === "zh-CN" ? "中 / EN" : "EN / 中"}
    </button>
  );
}
