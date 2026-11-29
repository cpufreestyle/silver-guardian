"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { request } from "@/lib/api/request";
import { auth } from "@eazo/sdk";
import { getGuestId } from "@/lib/guest";
import { toast } from "sonner";
import { MedReminders } from "./med-reminders";

type HealthType = "blood_pressure" | "blood_sugar" | "weight";

const TYPE_LABELS: Record<HealthType, { label: string; unit: string; hasTwo: boolean }> = {
  blood_pressure: { label: "血压", unit: "mmHg", hasTwo: true },
  blood_sugar:    { label: "血糖", unit: "mmol/L", hasTwo: false },
  weight:         { label: "体重", unit: "kg", hasTwo: false },
};

interface HealthRecord {
  id: number;
  type: string;
  value1: string;
  value2: string | null;
  recordedAt: string;
}

interface Props { user: { id?: string } }

export function HealthScreen({ user }: Props) {
  void user;
  const [activeType, setActiveType] = useState<HealthType>("blood_pressure");
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [v1, setV1] = useState("");
  const [v2, setV2] = useState("");
  const [saving, setSaving] = useState(false);
  const [warnMsg, setWarnMsg] = useState("");
  const [medicineResult, setMedicineResult] = useState("");
  const [identifying, setIdentifying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadRecords = useCallback(async () => {
    try {
      const res = await request(`/api/health?type=${activeType}`);
      if (res.ok) setRecords(await res.json());
    } catch { /* ignore */ }
  }, [activeType]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await request(`/api/health?type=${activeType}`);
        if (active && res.ok) setRecords(await res.json());
      } catch { /* ignore */ }
    })();
    return () => { active = false; };
  }, [activeType]);

  async function save() {
    if (!v1) return;
    setSaving(true);
    setWarnMsg("");
    try {
      const res = await request("/api/health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: activeType, value1: parseFloat(v1), value2: v2 ? parseFloat(v2) : undefined }),
      });
      if (res.ok) {
        const saved = await res.json().catch(() => null);
        setV1(""); setV2("");
        if (saved?.warning?.level === "warning") {
          setWarnMsg(saved.warning.message);
          toast(saved.warning.message, { duration: 8000, icon: "⚠️" });
        } else {
          toast.success("记录已保存");
        }
        loadRecords();
      }
    } finally { setSaving(false); }
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdentifying(true);
    setMedicineResult("");
    try {
      const formData = new FormData();
      formData.append("image", file);
      const sessionHeader = await auth.getSessionHeader();
      const guestId = getGuestId();
      const headers: Record<string, string> = {};
      if (sessionHeader) headers["x-eazo-session"] = sessionHeader;
      if (guestId) headers["x-eazo-guest"] = guestId;
      const res = await fetch("/api/identify-medicine", {
        method: "POST",
        headers,
        body: formData,
      });
      const data = await res.json();
      setMedicineResult(data.result || "识别失败，请重试。");
    } catch {
      setMedicineResult("识别失败，请检查网络后重试。");
    } finally {
      setIdentifying(false);
      e.target.value = "";
    }
  }

  const typeInfo = TYPE_LABELS[activeType];
  const recentRecords = records.filter((r) => r.type === activeType).slice(0, 7);

  return (
    <div className="px-4 py-4 space-y-4 pb-6">
      <h2 className="font-heading text-2xl text-[#FBEAD2]">健康记录</h2>

      {/* Type selector */}
      <div className="flex gap-2">
        {(Object.keys(TYPE_LABELS) as HealthType[]).map((t) => (
          <button
            key={t}
            onClick={() => setActiveType(t)}
            className={`flex-1 h-14 rounded-2xl text-lg font-medium transition-all ${
              activeType === t
                ? "bg-[#E8302A] text-white"
                : "bg-[rgba(251,234,210,0.10)] text-[rgba(251,234,210,0.7)] border border-[rgba(251,234,210,0.18)]"
            }`}
          >
            {TYPE_LABELS[t].label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="sg-panel p-4 space-y-3">
        <p className="text-[rgba(251,234,210,0.7)] text-base">
          记录{typeInfo.label}（{typeInfo.unit}）
        </p>
        <div className="flex gap-3">
          <input
            type="number"
            inputMode="decimal"
            value={v1}
            onChange={(e) => setV1(e.target.value)}
            placeholder={typeInfo.hasTwo ? "收缩压" : typeInfo.label}
            className="flex-1 h-14 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-xl text-center outline-none"
          />
          {typeInfo.hasTwo && (
            <input
              type="number"
              inputMode="decimal"
              value={v2}
              onChange={(e) => setV2(e.target.value)}
              placeholder="舒张压"
              className="flex-1 h-14 px-4 rounded-2xl bg-[rgba(251,234,210,0.10)] border border-[rgba(251,234,210,0.18)] text-[#FBEAD2] placeholder-[rgba(251,234,210,0.4)] text-xl text-center outline-none"
            />
          )}
        </div>
        <button
          onClick={save}
          disabled={saving || !v1}
          className="w-full h-14 rounded-2xl bg-[#E8302A] text-white text-xl font-bold disabled:opacity-40"
        >
          {saving ? "保存中..." : "保存记录"}
        </button>
        {warnMsg && (
          <div className="rounded-2xl bg-[rgba(232,48,42,0.16)] border-2 border-[#E8302A] p-3">
            <p className="text-[#FBEAD2] text-lg font-medium">⚠️ {warnMsg}</p>
          </div>
        )}
      </div>

      {/* Chart / recent values */}
      {recentRecords.length > 0 && (
        <div className="sg-panel p-4 space-y-3">
          <p className="text-[#FBEAD2] text-base font-medium">最近{recentRecords.length}次记录</p>
          <MiniChart records={recentRecords} />
          <div className="space-y-2">
            {recentRecords.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2 border-b border-[rgba(251,234,210,0.1)] last:border-0">
                <span className="text-[rgba(251,234,210,0.6)] text-sm">
                  {new Date(r.recordedAt).toLocaleDateString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="text-[#FBEAD2] text-lg font-medium">
                  {r.value1}{r.value2 ? `/${r.value2}` : ""} <span className="text-sm text-[rgba(251,234,210,0.5)]">{typeInfo.unit}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Medication reminders */}
      <MedReminders />

      {/* Medicine identifier */}
      <div className="sg-panel p-4 space-y-3">
        <p className="font-heading text-xl text-[#FBEAD2]">📷 拍照识药</p>
        <p className="text-[rgba(251,234,210,0.6)] text-sm">拍摄药盒或说明书，AI为您解读用法</p>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={identifying}
          className="w-full h-16 rounded-2xl bg-[rgba(232,149,74,0.2)] border-2 border-[rgba(232,149,74,0.4)] text-[#E8954A] text-xl font-bold disabled:opacity-50"
        >
          {identifying ? "识别中，请稍候..." : "📷 拍照 / 选图"}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
        {medicineResult && (
          <div className="bg-[rgba(251,234,210,0.08)] rounded-2xl p-4">
            <p className="text-[#FBEAD2] text-base leading-relaxed whitespace-pre-wrap">{medicineResult}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function MiniChart({ records }: { records: HealthRecord[] }) {
  const vals = records
    .slice()
    .reverse()
    .map((r) => parseFloat(r.value1));
  if (vals.length < 2) return null;
  const max = Math.max(...vals) + 10;
  const min = Math.max(0, Math.min(...vals) - 10);
  const range = max - min || 1;
  const w = 280, h = 60, step = w / (vals.length - 1);
  const points = vals
    .map((v, i) => `${i * step},${h - ((v - min) / range) * h}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: 60 }} preserveAspectRatio="none">
      <polyline
        points={points}
        fill="none"
        stroke="#E8302A"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {vals.map((v, i) => (
        <circle key={i} cx={i * step} cy={h - ((v - min) / range) * h} r="3.5" fill="#E8954A" />
      ))}
    </svg>
  );
}
