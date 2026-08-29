import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  guardianAlerts,
  guardianLinks,
  moodEntries,
  healthRecords,
  medReminders,
  medCheckins,
  users,
  type GuardianAlert,
  type GuardianLink,
} from "@/lib/db/schema";
import { cnDateStr, cnLast7Days } from "@/lib/date-cn";
import { ensureGuestUser } from "@/lib/db/queries/users";

// 生成 6 位易读绑定码（去掉易混字符 0/O/1/I）
function makeCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/** 老人：取当前有效绑定码（pending 未过期则复用；否则新建）。同时返回已绑定的家属列表。 */
export async function getOrCreateElderLink(elderUserId: string): Promise<{
  pendingCode: string | null;
  guardians: { label: string | null; boundAt: Date | null; guardianUserId: string }[];
}> {
  await ensureGuestUser(elderUserId);
  const links = await db
    .select()
    .from(guardianLinks)
    .where(eq(guardianLinks.elderUserId, elderUserId))
    .orderBy(desc(guardianLinks.createdAt));

  const bound = links.filter((l) => l.status === "bound" && l.guardianUserId);
  let pending = links.find((l) => l.status === "pending");

  if (!pending) {
    let code = makeCode();
    // 极小概率碰撞，重试几次
    for (let i = 0; i < 5; i++) {
      const exists = await db
        .select({ id: guardianLinks.id })
        .from(guardianLinks)
        .where(eq(guardianLinks.bindCode, code))
        .limit(1);
      if (exists.length === 0) break;
      code = makeCode();
    }
    const [created] = await db
      .insert(guardianLinks)
      .values({ elderUserId, bindCode: code, status: "pending" })
      .returning();
    pending = created;
  }

  return {
    pendingCode: pending?.bindCode ?? null,
    guardians: bound.map((l) => ({
      label: l.guardianLabel,
      boundAt: l.boundAt,
      guardianUserId: l.guardianUserId as string,
    })),
  };
}

/** 家属：用绑定码绑定一位老人。返回绑定结果。 */
export async function bindGuardianByCode(
  guardianUserId: string,
  code: string,
  label?: string,
  guardianPhone?: string
): Promise<{ ok: true; elderUserId: string } | { ok: false; reason: string }> {
  await ensureGuestUser(guardianUserId);
  const normalized = code.trim().toUpperCase();
  const [link] = await db
    .select()
    .from(guardianLinks)
    .where(eq(guardianLinks.bindCode, normalized))
    .limit(1);

  if (!link) return { ok: false, reason: "绑定码无效" };
  if (link.elderUserId === guardianUserId)
    return { ok: false, reason: "不能绑定自己" };
  if (link.status === "bound" && link.guardianUserId)
    return { ok: false, reason: "该绑定码已被使用" };

  await db
    .update(guardianLinks)
    .set({
      guardianUserId,
      guardianLabel: label?.trim() || "家属",
      guardianPhone: guardianPhone?.trim() || null,
      status: "bound",
      boundAt: new Date(),
    })
    .where(eq(guardianLinks.id, link.id));

  return { ok: true, elderUserId: link.elderUserId };
}

/** 老人：设置自己的联系电话（写入所有自己的绑定记录，供家属回拨）。 */
export async function setElderPhone(elderUserId: string, phone: string): Promise<void> {
  await db
    .update(guardianLinks)
    .set({ elderPhone: phone.trim() || null })
    .where(eq(guardianLinks.elderUserId, elderUserId));
}

/** 老人：读取已绑定家属的称呼与电话（供老人一键拨打）。 */
export async function getElderGuardianContacts(elderUserId: string): Promise<
  { label: string | null; phone: string | null }[]
> {
  const links = await db
    .select()
    .from(guardianLinks)
    .where(
      and(
        eq(guardianLinks.elderUserId, elderUserId),
        eq(guardianLinks.status, "bound")
      )
    );
  return links.map((l) => ({ label: l.guardianLabel, phone: l.guardianPhone }));
}

/** 家属：查询自己绑定的所有老人 userId 及称呼。 */
export async function getGuardianElders(guardianUserId: string): Promise<
  { elderUserId: string; elderName: string | null; label: string | null; elderPhone: string | null }[]
> {
  const links = await db
    .select()
    .from(guardianLinks)
    .where(
      and(
        eq(guardianLinks.guardianUserId, guardianUserId),
        eq(guardianLinks.status, "bound")
      )
    );
  if (links.length === 0) return [];

  const elderIds = links.map((l) => l.elderUserId);
  const elderRows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, elderIds));
  const nameMap = new Map(elderRows.map((u) => [u.id, u.name]));

  return links.map((l) => ({
    elderUserId: l.elderUserId,
    elderName: nameMap.get(l.elderUserId) ?? null,
    label: l.guardianLabel,
    elderPhone: l.elderPhone,
  }));
}

/** 老人的所有已绑定家属 userId（用于精准投递提示）。 */
export async function getElderGuardianIds(elderUserId: string): Promise<string[]> {
  const links = await db
    .select({ guardianUserId: guardianLinks.guardianUserId })
    .from(guardianLinks)
    .where(
      and(
        eq(guardianLinks.elderUserId, elderUserId),
        eq(guardianLinks.status, "bound")
      )
    );
  return links
    .map((l) => l.guardianUserId)
    .filter((id): id is string => Boolean(id));
}

/** 写入一条真实告警。 */
export async function createAlert(input: {
  elderUserId: string;
  type: "sos" | "low_mood" | "missed_med" | "health_warning";
  title: string;
  body?: string;
  location?: string;
}): Promise<GuardianAlert> {
  await ensureGuestUser(input.elderUserId);
  const [alert] = await db.insert(guardianAlerts).values(input).returning();
  return alert;
}

/** 检查今天是否已有同标题的告警（用于漏服提醒去重）。 */
export async function hasAlertTodayByTitle(
  elderUserId: string,
  type: "sos" | "low_mood" | "missed_med" | "health_warning",
  title: string
): Promise<boolean> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const rows = await db
    .select({ id: guardianAlerts.id })
    .from(guardianAlerts)
    .where(
      and(
        eq(guardianAlerts.elderUserId, elderUserId),
        eq(guardianAlerts.type, type),
        eq(guardianAlerts.title, title),
        gte(guardianAlerts.createdAt, start)
      )
    )
    .limit(1);
  return rows.length > 0;
}

/** 家属：拉取所有绑定老人的告警流（合并、按时间倒序）。 */
export async function getAlertsForGuardian(
  guardianUserId: string,
  limit = 40
): Promise<(GuardianAlert & { elderName: string | null })[]> {
  const elders = await getGuardianElders(guardianUserId);
  if (elders.length === 0) return [];
  const elderIds = elders.map((e) => e.elderUserId);
  const nameMap = new Map(elders.map((e) => [e.elderUserId, e.elderName]));

  const alerts = await db
    .select()
    .from(guardianAlerts)
    .where(inArray(guardianAlerts.elderUserId, elderIds))
    .orderBy(desc(guardianAlerts.createdAt))
    .limit(limit);

  return alerts.map((a) => ({ ...a, elderName: nameMap.get(a.elderUserId) ?? null }));
}

/** 家属：标记告警已处理（仅能处理自己绑定老人的告警）。 */
export async function markAlertHandled(
  guardianUserId: string,
  alertId: number
): Promise<boolean> {
  const elders = await getGuardianElders(guardianUserId);
  const elderIds = elders.map((e) => e.elderUserId);
  if (elderIds.length === 0) return false;

  const [alert] = await db
    .select()
    .from(guardianAlerts)
    .where(eq(guardianAlerts.id, alertId))
    .limit(1);
  if (!alert || !elderIds.includes(alert.elderUserId)) return false;

  await db
    .update(guardianAlerts)
    .set({ handled: 1 })
    .where(eq(guardianAlerts.id, alertId));
  return true;
}

/** 家属：拉取绑定老人的最新心情与血压摘要（数据看板用）。 */
export async function getGuardianDashboard(guardianUserId: string) {
  const elders = await getGuardianElders(guardianUserId);
  if (elders.length === 0) return [];

  const result = [];
  for (const elder of elders) {
    const moods = await db
      .select()
      .from(moodEntries)
      .where(eq(moodEntries.userId, elder.elderUserId))
      .orderBy(desc(moodEntries.recordedAt))
      .limit(7);
    const [latestBp] = await db
      .select()
      .from(healthRecords)
      .where(
        and(
          eq(healthRecords.userId, elder.elderUserId),
          eq(healthRecords.type, "blood_pressure")
        )
      )
      .orderBy(desc(healthRecords.recordedAt))
      .limit(1);
    result.push({ ...elder, moods, latestBp: latestBp ?? null });
  }
  return result;
}

// ─── 家属端「健康周报」：每位老人近 7 天汇总 ─────────────────────────
export interface WeeklyBpStat {
  count: number;
  sysAvg: number | null;
  sysMin: number | null;
  sysMax: number | null;
  diaAvg: number | null;
}
export interface WeeklySugarStat {
  count: number;
  avg: number | null;
  min: number | null;
  max: number | null;
}
export interface WeeklyMoodStat {
  count: number;
  avg: number | null; // 1-6
}
export interface WeeklyMedDay {
  date: string; // YYYY-MM-DD
  expected: number; // 当天应服条数
  checked: number; // 当天已打卡条数
}
export interface WeeklyMedStat {
  activeCount: number; // 当前生效的服药提醒条数
  checkedToday: number; // 今日已打卡条数
  adherenceToday: number | null; // 0-100，今日依从率
  expected7d: number; // 近 7 天应服总次数
  checked7d: number; // 近 7 天实服总次数
  adherence7d: number | null; // 0-100，近 7 天依从率
  days: WeeklyMedDay[]; // 近 7 天逐日（旧→新）
}
export interface ElderWeeklyReport {
  elderUserId: string;
  elderName: string | null;
  bp: WeeklyBpStat;
  sugar: WeeklySugarStat;
  mood: WeeklyMoodStat;
  med: WeeklyMedStat;
  bpAbnormalCount: number; // 近 7 天血压异常次数
  sugarAbnormalCount: number; // 近 7 天血糖异常次数
}

function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}
function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}
export async function getGuardianWeeklyReport(
  guardianUserId: string
): Promise<ElderWeeklyReport[]> {
  const elders = await getGuardianElders(guardianUserId);
  if (elders.length === 0) return [];

  const since = new Date();
  since.setDate(since.getDate() - 7);
  const days = cnLast7Days();
  const todayStr = days[days.length - 1];

  const reports: ElderWeeklyReport[] = [];
  for (const elder of elders) {
    const records = await db
      .select()
      .from(healthRecords)
      .where(
        and(
          eq(healthRecords.userId, elder.elderUserId),
          gte(healthRecords.recordedAt, since)
        )
      );

    const bpRows = records.filter((r) => r.type === "blood_pressure");
    const sysVals = bpRows.map((r) => toNum(r.value1)).filter((n): n is number => n !== null);
    const diaVals = bpRows.map((r) => toNum(r.value2)).filter((n): n is number => n !== null);
    const bpAbnormalCount = bpRows.filter((r) => {
      const s = toNum(r.value1);
      const d = toNum(r.value2);
      return (
        (s !== null && (s >= 180 || s <= 90)) ||
        (d !== null && (d >= 110 || d <= 60))
      );
    }).length;

    const sugarRows = records.filter((r) => r.type === "blood_sugar");
    const sugarVals = sugarRows.map((r) => toNum(r.value1)).filter((n): n is number => n !== null);
    const sugarAbnormalCount = sugarVals.filter((v) => v >= 16.7 || v <= 3.9).length;

    const moods = await db
      .select()
      .from(moodEntries)
      .where(
        and(
          eq(moodEntries.userId, elder.elderUserId),
          gte(moodEntries.recordedAt, since)
        )
      );
    const moodVals = moods.map((m) => m.mood);

    const meds = await db
      .select()
      .from(medReminders)
      .where(
        and(
          eq(medReminders.userId, elder.elderUserId),
          eq(medReminders.active, 1)
        )
      );
    const checkedToday = meds.filter((m) => m.lastCheckedDate === todayStr).length;

    // 近 7 天逐日打卡流水
    const checkins = await db
      .select()
      .from(medCheckins)
      .where(
        and(
          eq(medCheckins.userId, elder.elderUserId),
          gte(medCheckins.checkinDate, days[0])
        )
      );
    // 每天实服条数
    const checkedByDate = new Map<string, number>();
    for (const c of checkins) {
      checkedByDate.set(c.checkinDate, (checkedByDate.get(c.checkinDate) ?? 0) + 1);
    }
    // 每天应服条数：该提醒在当天已存在（createdAt 当天或更早）才计入
    const medDays: WeeklyMedDay[] = days.map((date) => {
      const expected = meds.filter((m) => cnDateStr(new Date(m.createdAt)) <= date).length;
      const checked = Math.min(checkedByDate.get(date) ?? 0, expected);
      return { date, expected, checked };
    });
    const expected7d = medDays.reduce((s, d) => s + d.expected, 0);
    const checked7d = medDays.reduce((s, d) => s + d.checked, 0);

    reports.push({
      elderUserId: elder.elderUserId,
      elderName: elder.elderName ?? null,
      bp: {
        count: bpRows.length,
        sysAvg: avg(sysVals),
        sysMin: sysVals.length ? Math.min(...sysVals) : null,
        sysMax: sysVals.length ? Math.max(...sysVals) : null,
        diaAvg: avg(diaVals),
      },
      sugar: {
        count: sugarVals.length,
        avg: avg(sugarVals),
        min: sugarVals.length ? Math.min(...sugarVals) : null,
        max: sugarVals.length ? Math.max(...sugarVals) : null,
      },
      mood: { count: moodVals.length, avg: avg(moodVals) },
      med: {
        activeCount: meds.length,
        checkedToday,
        adherenceToday: meds.length
          ? Math.round((checkedToday / meds.length) * 100)
          : null,
        expected7d,
        checked7d,
        adherence7d: expected7d
          ? Math.round((checked7d / expected7d) * 100)
          : null,
        days: medDays,
      },
      bpAbnormalCount,
      sugarAbnormalCount,
    });
  }
  return reports;
}

export type { GuardianLink, GuardianAlert };
