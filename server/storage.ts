import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, gte, lte, and } from "drizzle-orm";
import {
  type Baby, type InsertBaby,
  type Feeding, type InsertFeeding,
  type Sleep, type InsertSleep,
  type Diaper, type InsertDiaper,
  type GrowthRecord, type InsertGrowthRecord,
  type User, type InsertUser,
  babies, feedings, sleeps, diapers, growthRecords, users,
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

  getSleeps(babyId: number, from?: Date, to?: Date): Promise<Sleep[]>;
  getSleep(id: number): Promise<Sleep | undefined>;
  createSleep(sleep: InsertSleep): Promise<Sleep>;
  updateSleep(id: number, sleep: Partial<InsertSleep>): Promise<Sleep | undefined>;

  getDiapers(babyId: number, from?: Date, to?: Date): Promise<Diaper[]>;
  createDiaper(diaper: InsertDiaper): Promise<Diaper>;

  getGrowthRecords(babyId: number): Promise<GrowthRecord[]>;
  createGrowthRecord(record: InsertGrowthRecord): Promise<GrowthRecord>;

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
    return baby;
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

  async getGrowthRecords(babyId: number): Promise<GrowthRecord[]> {
    return db.select().from(growthRecords).where(eq(growthRecords.babyId, babyId)).orderBy(desc(growthRecords.date));
  }

  async createGrowthRecord(record: InsertGrowthRecord): Promise<GrowthRecord> {
    const [created] = await (db.insert(growthRecords) as any).values(record).returning();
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
