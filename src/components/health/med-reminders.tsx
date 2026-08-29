"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { request } from "@/lib/api/request";
import { toast } from "sonner";
import { useSpeechSynthesis } from "@/lib/hooks/use-speech";
import { cnToday, cnWeekday } from "@/lib/date-cn";

interface MedReminder {
  id: number;
  medName: string;
  time: string; // HH:MM
  dosage: string | null;
  lastCheckedDate: string | null;
}

interface MedWeek {
  days: { date: string; expected: number; checked: number }[];
  expected7d: number;
  checked7d: number;
  adherence7d: number | null;
}

function todayStr(): string {
  return cnToday();
}

function nowHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function MedReminders() {
  const [list, setList] = useState<MedReminder[]>([]);
  const [medName, setMedName] = useState("");
  const [time, setTime] = useState("08:00");
  const [dosage, setDosage] = useState("");
  const [adding, setAdding] = useState(false);
  const [showForm, setShowForm] = useState(false);
  // 记录本地已上报漏服的提醒，避免重复请求
  const reportedRef = useRef<Set<string>>(new Set());
  // 记录当天已"到点提醒本人"的提醒，避免重复弹窗
  const dueRef = useRef<Set<string>>(new Set());
  const [dueMed, setDueMed] = useState<MedReminder | null>(null);
  const [week, setWeek] = useState<MedWeek | null>(null);
  const { supported: ttsSupported, speak } = useSpeechSynthesis("zh-CN");

  const load = useCallback(async () => {
    try {
      const [resList, resWeek] = await Promise.all([
        request("/api/med"),
        request("/api/med/week"),
      ]);
      if (resList.ok) setList(await resList.json());
      if (resWeek.ok) setWeek(await resWeek.json());
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [resList, resWeek] = await Promise.all([
          request("/api/med"),
          request("/api/med/week"),
        ]);
        if (!active) return;
        if (resList.ok) setList(await resList.json());
        if (resWeek.ok) setWeek(await resWeek.json());
      } catch { /* ignore */ }
    })();
    return () => { active = false; };
  }, []);

  // 到点未确认 → 上报漏服告警并推送家属（每分钟检查一次）
  useEffect(() => {
    const check = async () => {
      const today = todayStr();
      const now = nowHM();
      for (const m of list) {
        const done = m.lastCheckedDate === today;
        // 逾期 30 分钟仍未打卡则上报
        const overdue = !done && now > addMinutes(m.time, 30);
        const key = `${today}:${m.id}`;
        if (overdue && !reportedRef.current.has(key)) {
          reportedRef.current.add(key);
          try {
            await request("/api/guardian/alert", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ type: "missed_med", medName: m.medName }),
            });
          } catch { /* ignore */ }
        }
      }
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [list]);

  // 到点提醒本人：到达设定时间（当天未打卡）时弹窗 + 语音朗读，每条每天只提一次
  useEffect(() => {
    const check = () => {
      const today = todayStr();
      const now = nowHM();
      for (const m of list) {
        const done = m.lastCheckedDate === today;
        const key = `${today}:${m.id}`;
        // 命中当天该时间点、尚未打卡、且本设备今天还没提醒过
        if (!done && now === m.time && !dueRef.current.has(key)) {
          dueRef.current.add(key);
          setDueMed(m);
          const line = `该吃药了，${m.medName}${m.dosage ? "，" + m.dosage : ""}`;
          if (ttsSupported) speak(line);
          toast(`💊 ${line}`, { duration: 10000 });
        }
      }
    };
    check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [list, ttsSupported, speak]);

  async function add() {
    if (!medName.trim() || !/^\d{2}:\d{2}$/.test(time)) {
      toast.error("请填写药名和时间");
      return;
    }
    setAdding(true);
    try {
      const res = await request("/api/med", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medName: medName.trim(), time, dosage: dosage.trim() }),
      });
      if (res.ok) {
        setMedName(""); setDosage(""); setTime("08:00"); setShowForm(false);
        toast.success("提醒已添加");
        load();
      }
    } finally { setAdding(false); }
  }

  async function checkin(id: number) {
    const res = await request("/api/med/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      toast.success("已确认服药 👍");
      if (dueMed?.id === id) setDueMed(null);
      load();
    }
  }

  async function remove(id: number) {
    const res = await request(`/api/med?id=${id}`, { method: "DELETE" });
    if (res.ok) { toast.success("已删除"); load(); }
  }

  const today = todayStr();

  return (
    <div className="sg-panel p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-heading text-xl text-[#FBEAD2]">💊 服药提醒</p>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="h-9 px-4 rounded-full bg-[rgba(232,149,74,0.2)] border border-[rgba(232,149,74,0.4)] text-[#E8954A] text-sm font-bold"
        >
          {showForm ? "取消" : "+ 添加"}
        </button>
      </div>

      {/* 到点提醒本人横幅 */}
      {dueMed && dueMed.lastCheckedDate !== today && (
        <div className="rounded-2xl bg-[rgba(232,48,42,0.18)] border-2 border-[#E8302A] p-4 space-y-3">
          <p className="text-[#FBEAD2] text-xl font-bold text-center">
            💊 该吃药了：{dueMed.medName}
          </p>
          {dueMed.dosage && (
            <p className="text-[rgba(251,234,210,0.75)] text-center">{dueMed.dosage}</p>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => checkin(dueMed.id)}
              className="flex-1 h-14 rounded-2xl bg-[#E8302A] text-white text-xl font-bold"
            >
              现在吃了 ✓
            </button>
            <button
              onClick={() => setDueMed(null)}
              className="h-14 px-5 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.25)] text-[rgba(251,234,210,0.8)] text-base"
            >
              稍后
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <div className="space-y-2 pt-1">
          <input
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            placeholder="药名，如 降压药"
            className="w-full h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-base outline-none"
          />
          <div className="flex gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-32 h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] text-base outline-none"
            />
            <input
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="用量，如 一次1片"
              className="flex-1 h-12 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-base outline-none"
            />
          </div>
          <button
            onClick={add}
            disabled={adding}
            className="w-full h-12 rounded-2xl bg-[#E8302A] text-white text-lg font-bold disabled:opacity-40"
          >
            {adding ? "添加中..." : "保存提醒"}
          </button>
        </div>
      )}

      {list.length === 0 && !showForm && (
        <p className="text-[rgba(251,234,210,0.5)] text-sm py-2">
          还没有服药提醒，点「+ 添加」设置吃药时间，到点会提醒您；逾期未确认会通知家属。
        </p>
      )}

      <div className="space-y-2">
        {list.map((m) => {
          const done = m.lastCheckedDate === today;
          return (
            <div
              key={m.id}
              className="flex items-center gap-3 py-2 border-b border-[rgba(251,234,210,0.1)] last:border-0"
            >
              <div className="w-16 text-center">
                <span className="text-[#E8954A] text-lg font-bold">{m.time}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[#FBEAD2] text-base font-medium truncate">{m.medName}</p>
                {m.dosage && (
                  <p className="text-[rgba(251,234,210,0.5)] text-sm truncate">{m.dosage}</p>
                )}
              </div>
              {done ? (
                <span className="text-[#8FCB9B] text-sm font-bold shrink-0">✓ 已服</span>
              ) : (
                <button
                  onClick={() => checkin(m.id)}
                  className="h-10 px-4 rounded-full bg-[#E8302A] text-white text-sm font-bold shrink-0"
                >
                  今天已吃
                </button>
              )}
              <button
                onClick={() => remove(m.id)}
                className="text-[rgba(251,234,210,0.4)] text-lg shrink-0 px-1"
                aria-label="删除"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>

      {/* 本周达成小格子：自我激励 */}
      {week && week.expected7d > 0 && <MedWeekGrid week={week} />}
    </div>
  );
}

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

/** 老人本人近 7 天服药达成：全达成=绿，部分=琥珀，未服=红，无需=灰。 */
function MedWeekGrid({ week }: { week: MedWeek }) {
  const pct = week.adherence7d ?? 0;
  const praise =
    pct >= 100
      ? "太棒了，这周一次都没落下 👏"
      : pct >= 70
      ? "做得不错，继续保持"
      : "别忘了按时吃药哦";
  return (
    <div className="pt-3 mt-1 border-t border-[rgba(251,234,210,0.1)]">
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-[#FBEAD2] text-base font-bold">本周吃药达成</p>
        <p className="text-[#E8954A] text-base font-bold">
          {pct}%
          <span className="text-[rgba(251,234,210,0.5)] text-sm font-normal ml-1">
            {week.checked7d}/{week.expected7d} 次
          </span>
        </p>
      </div>
      <div className="flex gap-1.5">
        {week.days.map((d) => {
          const ratio = d.expected > 0 ? d.checked / d.expected : -1;
          const bg =
            ratio < 0
              ? "bg-[rgba(251,234,210,0.08)]"
              : ratio >= 1
              ? "bg-[#5FAE6B]"
              : ratio > 0
              ? "bg-[#E8954A]"
              : "bg-[rgba(232,48,42,0.35)]";
          const wd = WEEKDAY[cnWeekday(d.date)];
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
              <div className={`w-full h-9 rounded-lg ${bg}`} />
              <span className="text-[rgba(251,234,210,0.55)] text-xs">{wd}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[rgba(251,234,210,0.6)] text-sm mt-2 text-center">{praise}</p>
    </div>
  );
}

function addMinutes(hm: string, mins: number): string {
  const [h, m] = hm.split(":").map(Number);
  const total = h * 60 + m + mins;
  const nh = Math.floor((total % 1440) / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}
