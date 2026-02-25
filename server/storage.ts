import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, gte, lte, and } from "drizzle-orm";
import {
  type Baby, type InsertBaby,
  type Feeding, type InsertFeeding,
  type Sleep, type InsertSleep,
  type Diaper, type InsertDiaper,
  type GrowthRecord, type InsertGrowthRecord,
  type BabyMember, type InsertBabyMember,
  type User, type InsertUser,
  babies, feedings, sleeps, diapers, growthRecords, babyMembers, users,
} from "@shared/schema";

export interface IStorage {
  getBabies(): Promise<Baby[]>;
  getBaby(id: number): Promise<Baby | undefined>;
  getBabyByTelegramChatId(chatId: string): Promise<Baby | undefined>;
  createBaby(baby: InsertBaby): Promise<Baby>;
  updateBaby(id: number, baby: Partial<InsertBaby>): Promise<Baby | undefined>;

  getFeedings(babyId: number, from?: Date, to?: Date): Promise<Feeding[]>;
  getFeeding(id: number): Promise<Feeding | undefined>;
  createFeeding(feeding: InsertFeeding): Promise<Feeding>;
  updateFeeding(id: number, feeding: Partial<InsertFeeding>): Promise<Feeding | undefined>;
  deleteFeeding(id: number): Promise<boolean>;
  deleteFeedingsByBabyAndDate(babyId: number, date: Date): Promise<number>;

  getSleeps(babyId: number, from?: Date, to?: Date): Promise<Sleep[]>;
  getSleep(id: number): Promise<Sleep | undefined>;
  createSleep(sleep: InsertSleep): Promise<Sleep>;
  updateSleep(id: number, sleep: Partial<InsertSleep>): Promise<Sleep | undefined>;
  deleteSleep(id: number): Promise<boolean>;
  deleteSleepsByBabyAndDate(babyId: number, date: Date): Promise<number>;

  getDiapers(babyId: number, from?: Date, to?: Date): Promise<Diaper[]>;
  createDiaper(diaper: InsertDiaper): Promise<Diaper>;
  deleteDiaper(id: number): Promise<boolean>;
  deleteDiapersByBabyAndDate(babyId: number, date: Date): Promise<number>;

  getGrowthRecords(babyId: number): Promise<GrowthRecord[]>;
  createGrowthRecord(record: InsertGrowthRecord): Promise<GrowthRecord>;

  getBabyMembers(babyId: number): Promise<BabyMember[]>;
  getBabyMemberByChatId(chatId: string): Promise<BabyMember | undefined>;
  createBabyMember(member: InsertBabyMember): Promise<BabyMember>;

  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

export class PostgresStorage implements IStorage {
  async getBabies(): Promise<Baby[]> {
    return db.select().from(babies).orderBy(babies.id);
  }

  async getBaby(id: number): Promise<Baby | undefined> {
    const [baby] = await db.select().from(babies).where(eq(babies.id, id));
    return baby;
  }

  async getBabyByTelegramChatId(chatId: string): Promise<Baby | undefined> {
    const [baby] = await db.select().from(babies).where(eq(babies.telegramChatId, chatId));
    if (baby) return baby;
    const member = await this.getBabyMemberByChatId(chatId);
    if (member) {
      return this.getBaby(member.babyId);
    }
    return undefined;
  }

  async createBaby(baby: InsertBaby): Promise<Baby> {
    const [created] = await (db.insert(babies) as any).values(baby).returning();
    return created;
  }

  async updateBaby(id: number, baby: Partial<InsertBaby>): Promise<Baby | undefined> {
    const [updated] = await db.update(babies).set(baby as any).where(eq(babies.id, id)).returning();
    return updated;
  }

  async getFeedings(babyId: number, from?: Date, to?: Date): Promise<Feeding[]> {
    const conditions = [eq(feedings.babyId, babyId)];
    if (from) conditions.push(gte(feedings.startTime, from));
    if (to) conditions.push(lte(feedings.startTime, to));
    return db.select().from(feedings).where(and(...conditions)).orderBy(desc(feedings.startTime));
  }

  async getFeeding(id: number): Promise<Feeding | undefined> {
    const [feeding] = await db.select().from(feedings).where(eq(feedings.id, id));
    return feeding;
  }

  async createFeeding(feeding: InsertFeeding): Promise<Feeding> {
    const [created] = await (db.insert(feedings) as any).values(feeding).returning();
    return created;
  }

  async updateFeeding(id: number, feeding: Partial<InsertFeeding>): Promise<Feeding | undefined> {
    const [updated] = await db.update(feedings).set(feeding as any).where(eq(feedings.id, id)).returning();
    return updated;
  }

  async deleteFeeding(id: number): Promise<boolean> {
    const result = await db.delete(feedings).where(eq(feedings.id, id)).returning();
    return result.length > 0;
  }

  async deleteFeedingsByBabyAndDate(babyId: number, date: Date): Promise<number> {
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    const result = await db.delete(feedings).where(
      and(eq(feedings.babyId, babyId), gte(feedings.startTime, date), lte(feedings.startTime, endOfDay))
    ).returning();
    return result.length;
  }

  async getSleeps(babyId: number, from?: Date, to?: Date): Promise<Sleep[]> {
    const conditions = [eq(sleeps.babyId, babyId)];
    if (from) conditions.push(gte(sleeps.startTime, from));
    if (to) conditions.push(lte(sleeps.startTime, to));
    return db.select().from(sleeps).where(and(...conditions)).orderBy(desc(sleeps.startTime));
  }

  async getSleep(id: number): Promise<Sleep | undefined> {
    const [sleep] = await db.select().from(sleeps).where(eq(sleeps.id, id));
    return sleep;
  }

  async createSleep(sleep: InsertSleep): Promise<Sleep> {
    const [created] = await (db.insert(sleeps) as any).values(sleep).returning();
    return created;
  }

  async updateSleep(id: number, sleep: Partial<InsertSleep>): Promise<Sleep | undefined> {
    const [updated] = await db.update(sleeps).set(sleep as any).where(eq(sleeps.id, id)).returning();
    return updated;
  }

  async deleteSleep(id: number): Promise<boolean> {
    const result = await db.delete(sleeps).where(eq(sleeps.id, id)).returning();
    return result.length > 0;
  }

  async deleteSleepsByBabyAndDate(babyId: number, date: Date): Promise<number> {
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    const result = await db.delete(sleeps).where(
      and(eq(sleeps.babyId, babyId), gte(sleeps.startTime, date), lte(sleeps.startTime, endOfDay))
    ).returning();
    return result.length;
  }

  async getDiapers(babyId: number, from?: Date, to?: Date): Promise<Diaper[]> {
    const conditions = [eq(diapers.babyId, babyId)];
    if (from) conditions.push(gte(diapers.time, from));
    if (to) conditions.push(lte(diapers.time, to));
    return db.select().from(diapers).where(and(...conditions)).orderBy(desc(diapers.time));
  }

  async createDiaper(diaper: InsertDiaper): Promise<Diaper> {
    const [created] = await (db.insert(diapers) as any).values(diaper).returning();
    return created;
  }

  async deleteDiaper(id: number): Promise<boolean> {
    const result = await db.delete(diapers).where(eq(diapers.id, id)).returning();
    return result.length > 0;
  }

  async deleteDiapersByBabyAndDate(babyId: number, date: Date): Promise<number> {
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    const result = await db.delete(diapers).where(
      and(eq(diapers.babyId, babyId), gte(diapers.time, date), lte(diapers.time, endOfDay))
    ).returning();
    return result.length;
  }

  async getGrowthRecords(babyId: number): Promise<GrowthRecord[]> {
    return db.select().from(growthRecords).where(eq(growthRecords.babyId, babyId)).orderBy(desc(growthRecords.date));
  }

  async createGrowthRecord(record: InsertGrowthRecord): Promise<GrowthRecord> {
    const [created] = await (db.insert(growthRecords) as any).values(record).returning();
    return created;
  }

  async getBabyMembers(babyId: number): Promise<BabyMember[]> {
    return db.select().from(babyMembers).where(eq(babyMembers.babyId, babyId));
  }

  async getBabyMemberByChatId(chatId: string): Promise<BabyMember | undefined> {
    const [member] = await db.select().from(babyMembers).where(eq(babyMembers.telegramChatId, chatId));
    return member;
  }

  async createBabyMember(member: InsertBabyMember): Promise<BabyMember> {
    const [created] = await (db.insert(babyMembers) as any).values(member).returning();
    return created;
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
}

export const storage = new PostgresStorage();
