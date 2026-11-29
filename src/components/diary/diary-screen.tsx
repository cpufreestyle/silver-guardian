"use client";

import { useState, useEffect, useCallback } from "react";
import { request } from "@/lib/api/request";
import { triggerAlert } from "@/lib/api";
import { toast } from "sonner";

const MOODS = [
  { value: 6, emoji: "😄", label: "很开心" },
  { value: 5, emoji: "🙂", label: "不错" },
  { value: 4, emoji: "😌", label: "平静" },
  { value: 3, emoji: "😐", label: "一般" },
  { value: 2, emoji: "😔", label: "低落" },
  { value: 1, emoji: "😢", label: "难过" },
];

interface MoodEntry {
  id: number;
  mood: number;
  content: string | null;
  recordedAt: string;
}

interface Props { user: { id?: string } }

export function DiaryScreen({ user }: Props) {
  void user;
  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await request("/api/mood");
      if (res.ok) setEntries(await res.json());
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await request("/api/mood");
        if (active && res.ok) setEntries(await res.json());
      } catch { /* ignore */ }
    })();
    return () => { active = false; };
  }, []);

  async function save() {
    if (!selectedMood) { toast("请先选择今天的心情"); return; }
    setSaving(true);
    try {
      const res = await request("/api/mood", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood: selectedMood, content: content.trim() || undefined }),
      });
      if (res.ok) {
        // 情绪预警：本次≤2，且加上最近记录里连续 3 天偏低，则通知家属
        const recentLow = [selectedMood, ...entries.slice(0, 2).map((e) => e.mood)];
        const shouldAlert =
          selectedMood <= 2 &&
          recentLow.length >= 3 &&
          recentLow.every((m) => m <= 2);
        if (shouldAlert) {
          triggerAlert({
            type: "low_mood",
            body: "连续多天心情偏低，建议今晚打个电话关心一下。",
          }).catch(() => {});
        }
        setSelectedMood(null); setContent("");
        toast.success("今天的心情已记录 💛");
        load();
      }
    } finally { setSaving(false); }
  }

  return (
    <div className="px-4 py-4 space-y-4 pb-6">
      <h2 className="font-heading text-2xl text-[#FBEAD2]">心情日记</h2>

      {/* Mood picker */}
      <div className="sg-panel p-4 space-y-4">
        <p className="text-[#FBEAD2] text-lg font-medium">今天心情怎么样？</p>
        <div className="grid grid-cols-3 gap-3">
          {MOODS.map((m) => (
            <button
              key={m.value}
              onClick={() => setSelectedMood(m.value)}
              className={`flex flex-col items-center gap-1 py-4 rounded-2xl border-2 transition-all ${
                selectedMood === m.value
                  ? "border-[#E8302A] bg-[rgba(232,48,42,0.15)] scale-105"
                  : "border-[rgba(251,234,210,0.15)] bg-[rgba(251,234,210,0.06)]"
              }`}
            >
              <span className="text-4xl">{m.emoji}</span>
              <span className="text-sm text-[rgba(251,234,210,0.8)]">{m.label}</span>
            </button>
          ))}
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="说说今天的事…（可选）"
          rows={3}
          className="w-full p-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-lg outline-none resize-none"
        />
        <button
          onClick={save}
          disabled={saving || !selectedMood}
          className="w-full h-14 rounded-2xl bg-[#E8302A] text-white text-xl font-bold disabled:opacity-40"
        >
          {saving ? "记录中..." : "记录今天"}
        </button>
      </div>

      {/* 7-day trend */}
      {entries.length > 0 && <MoodTrend entries={entries} />}

      {/* History */}
      {entries.length > 0 && (
        <div className="sg-panel p-4 space-y-3">
          <p className="text-[#FBEAD2] text-base font-medium">过往日记</p>
          <div className="space-y-3">
            {entries.slice(0, 8).map((e) => {
              const mood = MOODS.find((m) => m.value === e.mood);
              return (
                <div key={e.id} className="flex gap-3 py-2 border-b border-[rgba(251,234,210,0.1)] last:border-0">
                  <span className="text-3xl shrink-0">{mood?.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[rgba(251,234,210,0.6)] text-sm">
                      {new Date(e.recordedAt).toLocaleDateString("zh-CN", { month: "long", day: "numeric" })} · {mood?.label}
                    </p>
                    {e.content && <p className="text-[#FBEAD2] text-base mt-1">{e.content}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function MoodTrend({ entries }: { entries: MoodEntry[] }) {
  // Group last 7 days
  const days: { label: string; mood: number | null }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayEntries = entries.filter((e) => {
      const ed = new Date(e.recordedAt);
      return ed.toDateString() === d.toDateString();
    });
    const avg =
      dayEntries.length > 0
        ? dayEntries.reduce((s, e) => s + e.mood, 0) / dayEntries.length
        : null;
    days.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, mood: avg });
  }

  const moodColor = (m: number) =>
    m >= 5 ? "#7AE083" : m >= 4 ? "#E8954A" : m >= 3 ? "#FBEAD2" : "#E8302A";

  return (
    <div className="sg-panel p-4 space-y-3">
      <p className="text-[#FBEAD2] text-base font-medium">近7天心情趋势</p>
      <div className="flex items-end justify-between gap-2 h-32">
        {days.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            {d.mood != null ? (
              <div
                className="w-full rounded-lg transition-all"
                style={{
                  height: `${(d.mood / 6) * 100}%`,
                  minHeight: 8,
                  background: moodColor(d.mood),
                  opacity: 0.85,
                }}
              />
            ) : (
              <div className="w-full rounded-lg bg-[rgba(251,234,210,0.08)]" style={{ height: 8 }} />
            )}
            <span className="text-xs text-[rgba(251,234,210,0.5)]">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
