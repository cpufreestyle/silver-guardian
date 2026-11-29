"use client";

import { useEffect, useState } from "react";
import { notifications, device } from "@eazo/sdk";
import { toast } from "sonner";

/** 系统推送订阅开关，暖焰主题。移动端可真实开启，Web 端为占位提示。 */
export function PushToggle({ hint }: { hint?: string }) {
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isMobile] = useState(() =>
    typeof window !== "undefined" ? device.platform === "mobile" : true
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await notifications.isSubscribed();
        if (active) setSubscribed(res.subscribed);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const res = subscribed
        ? await notifications.unsubscribe()
        : await notifications.subscribe();
      setSubscribed(res.subscribed);
      toast.success(res.subscribed ? "已开启系统推送提醒" : "已关闭系统推送提醒");
    } catch {
      toast.error("在当前环境无法切换推送，请在 Eazo App 内操作");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-[#FBEAD2] text-lg font-medium">系统推送提醒</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm">
          {hint || "触发紧急求救或情绪预警时，收到手机系统通知"}
        </p>
        {!isMobile && (
          <p className="text-[rgba(232,149,74,0.85)] text-xs mt-1">
            在 Eazo App 内可开启真实系统推送
          </p>
        )}
      </div>
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={subscribed}
        className="shrink-0 relative w-16 h-9 rounded-full transition-colors disabled:opacity-50"
        style={{
          background: subscribed ? "#E8302A" : "rgba(251,234,210,0.18)",
        }}
      >
        <span
          className="absolute top-1 w-7 h-7 rounded-full bg-white transition-all"
          style={{ left: subscribed ? "calc(100% - 32px)" : "4px" }}
        />
      </button>
    </div>
  );
}
