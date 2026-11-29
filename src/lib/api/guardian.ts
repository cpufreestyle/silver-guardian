import { request } from "@/lib/api/request";

export interface ElderLinkInfo {
  pendingCode: string | null;
  guardians: { label: string | null; boundAt: string | null; guardianUserId: string }[];
}

export interface GuardianElder {
  elderUserId: string;
  elderName: string | null;
  label: string | null;
  elderPhone: string | null;
}

export interface GuardianAlertItem {
  id: number;
  elderUserId: string;
  elderName: string | null;
  type: "sos" | "low_mood" | "missed_med";
  title: string;
  body: string | null;
  location: string | null;
  handled: number;
  createdAt: string;
}

export interface DashboardMood {
  id: number;
  mood: number;
  content: string | null;
  recordedAt: string;
}

export interface DashboardEntry {
  elderUserId: string;
  elderName: string | null;
  label: string | null;
  moods: DashboardMood[];
  latestBp: { value1: string; value2: string | null; recordedAt: string } | null;
}

// ── 老人端 ──
export async function fetchElderLink(): Promise<ElderLinkInfo> {
  const res = await request("/api/guardian/code");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function triggerAlert(input: {
  type: "sos" | "low_mood";
  body?: string;
  location?: string;
}): Promise<{ ok: boolean; alertId: number; boundGuardians: number; pushDelivered: number }> {
  const res = await request("/api/guardian/alert", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── 家属端 ──
export async function fetchGuardianElders(): Promise<GuardianElder[]> {
  const res = await request("/api/guardian/bind");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function bindElderByCode(
  code: string,
  label?: string,
  phone?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await request("/api/guardian/bind", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, label, phone }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data.error || "绑定失败" };
  return { ok: true };
}

export async function fetchGuardianAlerts(): Promise<GuardianAlertItem[]> {
  const res = await request("/api/guardian/alerts");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function markAlertHandled(alertId: number): Promise<boolean> {
  const res = await request("/api/guardian/alerts", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ alertId }),
  });
  return res.ok;
}

export async function fetchGuardianDashboard(): Promise<DashboardEntry[]> {
  const res = await request("/api/guardian/dashboard");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── 健康周报 ──
export interface ElderWeeklyReport {
  elderUserId: string;
  elderName: string | null;
  bp: {
    count: number;
    sysAvg: number | null;
    sysMin: number | null;
    sysMax: number | null;
    diaAvg: number | null;
  };
  sugar: { count: number; avg: number | null; min: number | null; max: number | null };
  mood: { count: number; avg: number | null };
  med: {
    activeCount: number;
    checkedToday: number;
    adherenceToday: number | null;
    expected7d: number;
    checked7d: number;
    adherence7d: number | null;
    days: { date: string; expected: number; checked: number }[];
  };
  bpAbnormalCount: number;
  sugarAbnormalCount: number;
}

export async function fetchGuardianWeeklyReport(): Promise<ElderWeeklyReport[]> {
  const res = await request("/api/guardian/report");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
