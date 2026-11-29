import type { InferSelectModel } from "drizzle-orm";
import {
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./users";

// ─── Health Records ────────────────────────────────────────────────────
export const healthRecords = pgTable(
  "health_records",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 32 }).notNull(), // blood_pressure | blood_sugar | weight
    value1: numeric("value1", { precision: 6, scale: 2 }), // systolic / mmol/L / kg
    value2: numeric("value2", { precision: 6, scale: 2 }), // diastolic (bp only)
    note: text("note"),
    recordedAt: timestamp("recorded_at").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("hr_user_idx").on(t.userId),
    typeIdx: index("hr_type_idx").on(t.type),
  })
);

// ─── Mood / Diary Entries ──────────────────────────────────────────────
export const moodEntries = pgTable(
  "mood_entries",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mood: integer("mood").notNull(), // 1-6
    content: text("content"),
    recordedAt: timestamp("recorded_at").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("me_user_idx").on(t.userId),
    dateIdx: index("me_date_idx").on(t.recordedAt),
  })
);

// ─── Emergency Contacts ────────────────────────────────────────────────
export const emergencyContacts = pgTable(
  "emergency_contacts",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    relation: text("relation"),
    phone: varchar("phone", { length: 32 }),
    sortOrder: integer("sort_order").default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("ec_user_idx").on(t.userId),
  })
);

// ─── SOS Events ───────────────────────────────────────────────────────
export const sosEvents = pgTable(
  "sos_events",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    triggeredAt: timestamp("triggered_at").notNull().defaultNow(),
    location: text("location"),
    resolved: integer("resolved").default(0),
  },
  (t) => ({
    userIdx: index("sos_user_idx").on(t.userId),
  })
);

export type HealthRecord = InferSelectModel<typeof healthRecords>;
export type MoodEntry = InferSelectModel<typeof moodEntries>;
export type EmergencyContact = InferSelectModel<typeof emergencyContacts>;
export type SosEvent = InferSelectModel<typeof sosEvents>;

// ─── Guardian Links（老人 ↔ 家属 真实绑定关系）─────────────────────────
// elderUserId: 生成绑定码的老人；guardianUserId: 完成绑定的家属（未绑定时为 null）
export const guardianLinks = pgTable(
  "guardian_links",
  {
    id: serial("id").primaryKey(),
    elderUserId: varchar("elder_user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    guardianUserId: varchar("guardian_user_id", { length: 128 }).references(
      () => users.id,
      { onDelete: "cascade" }
    ),
    bindCode: varchar("bind_code", { length: 12 }).notNull().unique(),
    status: varchar("status", { length: 16 }).notNull().default("pending"), // pending | bound
    guardianLabel: text("guardian_label"), // 家属自定义称呼，如「女儿」
    guardianPhone: varchar("guardian_phone", { length: 32 }), // 家属联系电话（供老人回拨）
    elderPhone: varchar("elder_phone", { length: 32 }), // 老人电话（供家属回拨，绑定时可留空）
    boundAt: timestamp("bound_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    elderIdx: index("gl_elder_idx").on(t.elderUserId),
    guardianIdx: index("gl_guardian_idx").on(t.guardianUserId),
    codeIdx: index("gl_code_idx").on(t.bindCode),
  })
);

// ─── Guardian Alerts（真实告警流：SOS / 心情低落）──────────────────────
export const guardianAlerts = pgTable(
  "guardian_alerts",
  {
    id: serial("id").primaryKey(),
    elderUserId: varchar("elder_user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 24 }).notNull(), // sos | low_mood
    title: text("title").notNull(),
    body: text("body"),
    location: text("location"),
    handled: integer("handled").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    elderIdx: index("ga_elder_idx").on(t.elderUserId),
    createdIdx: index("ga_created_idx").on(t.createdAt),
  })
);

export type GuardianLink = InferSelectModel<typeof guardianLinks>;
export type GuardianAlert = InferSelectModel<typeof guardianAlerts>;

// ─── Medication Reminders（服药提醒）──────────────────────────────────
export const medReminders = pgTable(
  "med_reminders",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    medName: text("med_name").notNull(), // 药名
    time: varchar("time", { length: 5 }).notNull(), // HH:MM
    dosage: text("dosage"), // 用量说明，如「一次1片」
    lastCheckedDate: varchar("last_checked_date", { length: 10 }), // 最近打卡日期 YYYY-MM-DD
    active: integer("active").notNull().default(1),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("mr_user_idx").on(t.userId),
  })
);

export type MedReminder = InferSelectModel<typeof medReminders>;

// ─── 服药打卡逐日流水（用于真实近 7 天依从率）───────────────────────────
export const medCheckins = pgTable(
  "med_checkins",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id", { length: 128 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    medReminderId: integer("med_reminder_id")
      .notNull()
      .references(() => medReminders.id, { onDelete: "cascade" }),
    checkinDate: varchar("checkin_date", { length: 10 }).notNull(), // YYYY-MM-DD
    medTime: varchar("med_time", { length: 5 }).notNull(), // HH:MM，记录当时提醒时间点
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("mc_user_idx").on(t.userId),
    dateIdx: index("mc_date_idx").on(t.checkinDate),
    // 同一提醒同一天只允许一条打卡记录
    uniqReminderDate: uniqueIndex("mc_reminder_date_uniq").on(
      t.medReminderId,
      t.checkinDate
    ),
  })
);

export type MedCheckin = InferSelectModel<typeof medCheckins>;
