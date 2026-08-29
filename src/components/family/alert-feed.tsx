"use client";

import { markAlertHandled, type GuardianAlertItem } from "@/lib/api";
import { useState } from "react";

/** 家属端：绑定老人的真实告警流。 */
export function AlertFeed({
  alerts,
  onRefresh,
}: {
  alerts: GuardianAlertItem[];
  onRefresh: () => void;
}) {
  const [handling, setHandling] = useState<number | null>(null);

  async function handle(id: number) {
    setHandling(id);
    const ok = await markAlertHandled(id);
    setHandling(null);
    if (ok) onRefresh();
  }

  const active = alerts.filter((a) => a.handled === 0);

  return (
    <div className="sg-panel p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[#FBEAD2] text-base font-medium">守护告警</p>
        {active.length > 0 && (
          <span className="px-3 py-1 rounded-full bg-[rgba(232,48,42,0.25)] text-[#FBEAD2] text-sm font-bold">
            {active.length} 条待处理
          </span>
        )}
      </div>

      {alerts.length === 0 ? (
        <p className="text-[rgba(251,234,210,0.4)] text-base py-4 text-center">
          暂无告警，长辈一切安好 🌿
        </p>
      ) : (
        <div className="space-y-3">
          {alerts.slice(0, 12).map((a) => {
            const isSos = a.type === "sos";
            const done = a.handled === 1;
            return (
              <div
                key={a.id}
                className="rounded-2xl p-3 border"
                style={{
                  background: done
                    ? "rgba(251,234,210,0.05)"
                    : isSos
                    ? "rgba(232,48,42,0.16)"
                    : "rgba(232,149,74,0.14)",
                  borderColor: done
                    ? "rgba(251,234,210,0.12)"
                    : isSos
                    ? "rgba(232,48,42,0.5)"
                    : "rgba(232,149,74,0.4)",
                }}
              >
                <div className="flex items-start gap-2">
                  <span className="text-2xl shrink-0">{isSos ? "🆘" : "💛"}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-base font-bold ${done ? "text-[rgba(251,234,210,0.5)]" : "text-[#FBEAD2]"}`}>
                      {a.title}
                    </p>
                    {a.body && (
                      <p className="text-[rgba(251,234,210,0.7)] text-sm mt-0.5">{a.body}</p>
                    )}
                    {a.location && (
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(a.location)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-[#E8954A] text-sm mt-1 underline"
                      >
                        📍 查看位置 {a.location}
                      </a>
                    )}
                    <p className="text-[rgba(251,234,210,0.45)] text-xs mt-1">
                      {new Date(a.createdAt).toLocaleString("zh-CN", {
                        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
                {!done ? (
                  <button
                    onClick={() => handle(a.id)}
                    disabled={handling === a.id}
                    className="mt-2 w-full h-11 rounded-xl bg-[rgba(251,234,210,0.9)] text-[#321106] font-bold disabled:opacity-50"
                  >
                    {handling === a.id ? "处理中..." : "我已联系 / 标记已处理"}
                  </button>
                ) : (
                  <p className="mt-1 text-green-300 text-sm">✓ 已处理</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
