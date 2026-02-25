import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, real, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const babies = pgTable("babies", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  telegramChatId: text("telegram_chat_id").unique(),
  name: text("name").notNull(),
  birthDate: date("birth_date").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertBabySchema = createInsertSchema(babies).omit({ createdAt: true });
export type InsertBaby = z.infer<typeof insertBabySchema>;
export type Baby = typeof babies.$inferSelect;

export const feedings = pgTable("feedings", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  babyId: integer("baby_id").notNull().references(() => babies.id),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  type: text("type").notNull(),
  amountMl: integer("amount_ml"),
  notes: text("notes"),
});

export const insertFeedingSchema = createInsertSchema(feedings);
export type InsertFeeding = z.infer<typeof insertFeedingSchema>;
export type Feeding = typeof feedings.$inferSelect;

export const sleeps = pgTable("sleeps", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  babyId: integer("baby_id").notNull().references(() => babies.id),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  location: text("location"),
  notes: text("notes"),
});

export const insertSleepSchema = createInsertSchema(sleeps);
export type InsertSleep = z.infer<typeof insertSleepSchema>;
export type Sleep = typeof sleeps.$inferSelect;

export const diapers = pgTable("diapers", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  babyId: integer("baby_id").notNull().references(() => babies.id),
  time: timestamp("time").notNull(),
  type: text("type").notNull(),
  notes: text("notes"),
});

export const insertDiaperSchema = createInsertSchema(diapers);
export type InsertDiaper = z.infer<typeof insertDiaperSchema>;
export type Diaper = typeof diapers.$inferSelect;

export const growthRecords = pgTable("growth_records", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  babyId: integer("baby_id").notNull().references(() => babies.id),
  date: date("date").notNull(),
  weightG: integer("weight_g"),
  heightCm: real("height_cm"),
  headCm: real("head_cm"),
  notes: text("notes"),
});

export const insertGrowthRecordSchema = createInsertSchema(growthRecords);
export type InsertGrowthRecord = z.infer<typeof insertGrowthRecordSchema>;
export type GrowthRecord = typeof growthRecords.$inferSelect;

export const babyMembers = pgTable("baby_members", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  babyId: integer("baby_id").notNull().references(() => babies.id),
  telegramChatId: text("telegram_chat_id").notNull(),
  role: text("role").notNull().default("parent"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertBabyMemberSchema = createInsertSchema(babyMembers).omit({ createdAt: true });
export type InsertBabyMember = z.infer<typeof insertBabyMemberSchema>;
export type BabyMember = typeof babyMembers.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
