import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { medReminders, medCheckins, type MedReminder } from "@/lib/db/schema";
import { cnToday, cnDateStr, cnLast7Days } from "@/lib/date-cn";
import { ensureGuestUser } from "@/lib/db/queries/users";

// 兼容旧调用：中国时区下的今天 YYYY-MM-DD
export function todayStr(): string {
  return cnToday();
}

export interface MedWeekDay {
  date: string; // YYYY-MM-DD
  expected: number;
  checked: number;
}
export interface MedWeekProgress {
  days: MedWeekDay[];
  expected7d: number;
  checked7d: number;
  adherence7d: number | null; // 0-100
}

/** 老人本人近 7 天服药达成（复用逐日流水表逻辑）。 */
export async function getMedWeekProgress(userId: string): Promise<MedWeekProgress> {
  const days = cnLast7Days();
  const meds = await db
    .select()
    .from(medReminders)
    .where(and(eq(medReminders.userId, userId), eq(medReminders.active, 1)));

  const checkins = await db
    .select()
    .from(medCheckins)
    .where(
      and(eq(medCheckins.userId, userId), gte(medCheckins.checkinDate, days[0]))
    );
  const checkedByDate = new Map<string, number>();
  for (const c of checkins) {
    checkedByDate.set(c.checkinDate, (checkedByDate.get(c.checkinDate) ?? 0) + 1);
  }
  // 每天应服条数：该提醒在当天已存在（createdAt 当天或更早）才计入
  const medDays: MedWeekDay[] = days.map((date) => {
    const expected = meds.filter((m) => cnDateStr(new Date(m.createdAt)) <= date).length;
    const checked = Math.min(checkedByDate.get(date) ?? 0, expected);
    return { date, expected, checked };
  });
  const expected7d = medDays.reduce((s, d) => s + d.expected, 0);
  const checked7d = medDays.reduce((s, d) => s + d.checked, 0);
  return {
    days: medDays,
    expected7d,
    checked7d,
    adherence7d: expected7d ? Math.round((checked7d / expected7d) * 100) : null,
  };
}

export async function listMedReminders(userId: string): Promise<MedReminder[]> {
  return db
    .select()
    .from(medReminders)
    .where(and(eq(medReminders.userId, userId), eq(medReminders.active, 1)))
    .orderBy(asc(medReminders.time));
}

export async function createMedReminder(input: {
  userId: string;
  medName: string;
  time: string;
  dosage?: string;
}): Promise<MedReminder> {
  await ensureGuestUser(input.userId);
  const [row] = await db
    .insert(medReminders)
    .values({
      userId: input.userId,
      medName: input.medName,
      time: input.time,
      dosage: input.dosage || null,
    })
    .returning();
  return row;
}

/** 软删除（停用）一条提醒，仅限本人。 */
export async function deactivateMedReminder(userId: string, id: number): Promise<boolean> {
  const [row] = await db
    .select()
    .from(medReminders)
    .where(eq(medReminders.id, id))
    .limit(1);
  if (!row || row.userId !== userId) return false;
  await db.update(medReminders).set({ active: 0 }).where(eq(medReminders.id, id));
  return true;
}

/** 今日打卡（确认已服药），仅限本人。 */
export async function checkinMedReminder(userId: string, id: number): Promise<boolean> {
  const [row] = await db
    .select()
    .from(medReminders)
    .where(eq(medReminders.id, id))
    .limit(1);
  if (!row || row.userId !== userId) return false;
  const today = todayStr();
  await db
    .update(medReminders)
    .set({ lastCheckedDate: today })
    .where(eq(medReminders.id, id));
  // 写入逐日打卡流水（同一提醒同一天幂等，靠唯一索引去重）
  await db
    .insert(medCheckins)
    .values({
      userId,
      medReminderId: id,
      checkinDate: today,
      medTime: row.time,
    })
    .onConflictDoNothing();
  return true;
}

export type { MedReminder };
