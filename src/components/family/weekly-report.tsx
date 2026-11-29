"use client";

import type { ElderWeeklyReport } from "@/lib/api";
import { cnWeekday } from "@/lib/date-cn";

const MOOD_LABELS = ["", "很差", "低落", "一般", "还行", "不错", "很好"];

function moodText(avg: number | null): string {
  if (avg === null) return "—";
  const idx = Math.max(1, Math.min(6, Math.round(avg)));
  return `${MOOD_LABELS[idx]}（${avg}）`;
}

function Stat({
  label,
  value,
  sub,
  danger,
}: {
  label: string;
  value: string;
  sub?: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-[rgba(251,234,210,0.06)] p-3">
      <p className="text-[rgba(251,234,210,0.6)] text-sm">{label}</p>
      <p
        className={`text-xl font-bold mt-0.5 ${
          danger ? "text-[#E8302A]" : "text-[#FBEAD2]"
        }`}
      >
        {value}
      </p>
      {sub && <p className="text-[rgba(251,234,210,0.5)] text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

function ElderReportCard({ r }: { r: ElderWeeklyReport }) {
  const bpValue =
    r.bp.sysAvg !== null
      ? `${r.bp.sysAvg}/${r.bp.diaAvg ?? "—"}`
      : "暂无记录";
  const bpSub =
    r.bp.count > 0
      ? `${r.bp.count} 次 · 峰值 ${r.bp.sysMax ?? "—"}${
          r.bpAbnormalCount > 0 ? ` · 异常 ${r.bpAbnormalCount} 次` : ""
        }`
      : "近 7 天未测量";

  const sugarValue = r.sugar.avg !== null ? `${r.sugar.avg}` : "暂无记录";
  const sugarSub =
    r.sugar.count > 0
      ? `mmol/L · ${r.sugar.count} 次${
          r.sugarAbnormalCount > 0 ? ` · 异常 ${r.sugarAbnormalCount} 次` : ""
        }`
      : "近 7 天未测量";

  const medValue =
    r.med.activeCount > 0
      ? `${r.med.adherence7d ?? 0}%`
      : "未设提醒";
  const medSub =
    r.med.activeCount > 0
      ? `近 7 天 ${r.med.checked7d}/${r.med.expected7d} 次 · 今日 ${r.med.checkedToday}/${r.med.activeCount}`
      : "长辈未添加服药提醒";

  return (
    <div className="rounded-2xl bg-[rgba(251,234,210,0.04)] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold text-[#FBEAD2]">
          {r.elderName || "长辈"}
        </p>
        {(r.bpAbnormalCount > 0 || r.sugarAbnormalCount > 0) && (
          <span className="text-sm font-bold text-[#E8302A] bg-[rgba(232,48,42,0.15)] px-2 py-0.5 rounded-full">
            近 7 天有异常
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="血压均值"
          value={bpValue}
          sub={bpSub}
          danger={r.bpAbnormalCount > 0}
        />
        <Stat
          label="血糖均值"
          value={sugarValue}
          sub={sugarSub}
          danger={r.sugarAbnormalCount > 0}
        />
        <Stat label="心情均值" value={moodText(r.mood.avg)} sub={`${r.mood.count} 条记录`} />
        <Stat
          label="服药依从(7天)"
          value={medValue}
          sub={medSub}
          danger={r.med.activeCount > 0 && (r.med.adherence7d ?? 0) < 100}
        />
      </div>
      {r.med.activeCount > 0 && <MedWeekGrid days={r.med.days} />}
    </div>
  );
}

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

/** 近 7 天服药达成小格子：全达成=绿，部分=琥珀，未服/无=灰。 */
function MedWeekGrid({
  days,
}: {
  days: { date: string; expected: number; checked: number }[];
}) {
  return (
    <div>
      <p className="text-[rgba(251,234,210,0.5)] text-xs mb-1.5">近 7 天服药</p>
      <div className="flex gap-1.5">
        {days.map((d) => {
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
              <div
                className={`w-full h-7 rounded-lg ${bg}`}
                title={`${d.date}：${d.checked}/${d.expected}`}
              />
              <span className="text-[rgba(251,234,210,0.5)] text-[11px]">{wd}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeeklyReport({ reports }: { reports: ElderWeeklyReport[] }) {
  if (reports.length === 0) return null;
  return (
    <div className="sg-panel p-4 space-y-3">
      <div>
        <p className="font-heading text-xl text-[#FBEAD2]">📊 健康周报</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm mt-0.5">
          长辈近 7 天血压、血糖、心情与服药依从情况
        </p>
      </div>
      <div className="space-y-3">
        {reports.map((r) => (
          <ElderReportCard key={r.elderUserId} r={r} />
        ))}
      </div>
    </div>
  );
}
