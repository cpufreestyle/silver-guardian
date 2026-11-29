"use client";

import { useEffect, useState } from "react";
import { request } from "@/lib/api/request";
import { cnToday } from "@/lib/date-cn";

const MOOD_TEXT: Record<number, string> = {
  6: "很开心", 5: "不错", 4: "平静", 3: "一般", 2: "低落", 1: "难过",
};

function todayStr(): string {
  return cnToday();
}

interface StatusData {
  bp: string | null;
  bpTime: string | null;
  mood: number | null;
  medTotal: number;
  medDone: number;
}

/** 首页真实状态卡：最新血压 / 最新心情 / 今日服药完成情况。 */
export function StatusCard() {
  const [data, setData] = useState<StatusData | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [bpRes, moodRes, medRes] = await Promise.all([
          request("/api/health?type=blood_pressure"),
          request("/api/mood"),
          request("/api/med"),
        ]);
        const bp = bpRes.ok ? await bpRes.json() : [];
        const moods = moodRes.ok ? await moodRes.json() : [];
        const meds = medRes.ok ? await medRes.json() : [];
        const today = todayStr();
        const latestBp = Array.isArray(bp) && bp[0] ? bp[0] : null;
        const latestMood = Array.isArray(moods) && moods[0] ? moods[0] : null;
        const medList = Array.isArray(meds) ? meds : [];
        if (active) {
          setData({
            bp: latestBp ? `${latestBp.value1}/${latestBp.value2}` : null,
            bpTime: latestBp?.recordedAt ?? null,
            mood: latestMood?.mood ?? null,
            medTotal: medList.length,
            medDone: medList.filter((m: { lastCheckedDate?: string }) => m.lastCheckedDate === today).length,
          });
        }
      } catch {
        if (active) setData({ bp: null, bpTime: null, mood: null, medTotal: 0, medDone: 0 });
      }
    })();
    return () => { active = false; };
  }, []);

  const parts: string[] = [];
  if (data?.bp) parts.push(`血压 ${data.bp}`);
  if (data?.medTotal) parts.push(`服药 ${data.medDone}/${data.medTotal}`);
  if (data?.mood) parts.push(`心情${MOOD_TEXT[data.mood] ?? ""}`);
  const summary = parts.length ? parts.join(" · ") : "今天还没有记录，去「健康」页记一笔吧";

  const allMedDone = !data?.medTotal || data.medDone >= data.medTotal;
  const ok = allMedDone && (!data?.mood || data.mood >= 3);
  const dotColor = ok ? "bg-green-400" : "bg-[#E8954A]";
  const dotGlow = ok ? "0 0 14px rgba(122,224,131,0.8)" : "0 0 14px rgba(232,149,74,0.8)";

  const timeText = data?.bpTime
    ? new Date(data.bpTime).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div className="sg-panel p-4 flex items-center gap-3">
      <div className={`w-3 h-3 rounded-full shrink-0 ${dotColor}`} style={{ boxShadow: dotGlow }} />
      <div className="flex-1 min-w-0">
        <p className="text-[#FBEAD2] text-base font-medium">
          {ok ? "今日状态正常" : "有一项待关注"}
        </p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm">{summary}</p>
      </div>
      {timeText && <span className="text-[rgba(251,234,210,0.5)] text-sm shrink-0">{timeText}</span>}
    </div>
  );
}
