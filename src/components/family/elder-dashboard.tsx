"use client";

import type { DashboardEntry } from "@/lib/api";

const MOODS = [
  { value: 6, emoji: "😄", label: "很开心" },
  { value: 5, emoji: "🙂", label: "不错" },
  { value: 4, emoji: "😌", label: "平静" },
  { value: 3, emoji: "😐", label: "一般" },
  { value: 2, emoji: "😔", label: "低落" },
  { value: 1, emoji: "😢", label: "难过" },
];

/** 家属端：每位绑定老人的心情/血压看板。 */
export function ElderDashboard({ entries }: { entries: DashboardEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <div className="space-y-3">
      {entries.map((e) => {
        const latestMood = e.moods[0];
        const moodInfo = latestMood
          ? MOODS.find((m) => m.value === latestMood.mood)
          : null;
        return (
          <div key={e.elderUserId} className="sg-panel p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">👵</span>
              <p className="text-[#FBEAD2] text-lg font-medium">
                {e.elderName || "长辈"}
                {e.label && (
                  <span className="text-[rgba(251,234,210,0.5)] text-sm ml-2">（{e.label}）</span>
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[rgba(251,234,210,0.06)] p-3">
                <p className="text-[rgba(251,234,210,0.6)] text-xs">最新心情</p>
                {moodInfo ? (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-3xl">{moodInfo.emoji}</span>
                    <span className="text-[#FBEAD2] text-base">{moodInfo.label}</span>
                  </div>
                ) : (
                  <p className="text-[rgba(251,234,210,0.4)] mt-1 text-sm">暂无</p>
                )}
              </div>
              <div className="rounded-xl bg-[rgba(251,234,210,0.06)] p-3">
                <p className="text-[rgba(251,234,210,0.6)] text-xs">最新血压</p>
                {e.latestBp ? (
                  <p className="text-[#FBEAD2] text-xl font-bold mt-1">
                    {e.latestBp.value1}/{e.latestBp.value2}
                    <span className="text-xs font-normal text-[rgba(251,234,210,0.5)]"> mmHg</span>
                  </p>
                ) : (
                  <p className="text-[rgba(251,234,210,0.4)] mt-1 text-sm">暂无</p>
                )}
              </div>
            </div>

            {/* 7-day mood strip */}
            {e.moods.length > 0 && (
              <div className="flex items-end gap-1.5 h-16">
                {e.moods
                  .slice()
                  .reverse()
                  .map((m) => (
                    <div
                      key={m.id}
                      className="flex-1 rounded-md"
                      style={{
                        height: `${(m.mood / 6) * 100}%`,
                        minHeight: 6,
                        background:
                          m.mood >= 5 ? "#7AE083" : m.mood >= 3 ? "#E8954A" : "#E8302A",
                        opacity: 0.85,
                      }}
                      title={`心情 ${m.mood}/6`}
                    />
                  ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
