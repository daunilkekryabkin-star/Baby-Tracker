import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertBabySchema, insertFeedingSchema, insertSleepSchema, insertDiaperSchema, insertGrowthRecordSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/babies", async (_req, res) => {
    const allBabies = await storage.getBabies();
    res.json(allBabies);
  });

  app.post("/api/babies", async (req, res) => {
    const parsed = insertBabySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const baby = await storage.createBaby(parsed.data);
    res.status(201).json(baby);
  });

  app.get("/api/babies/:id", async (req, res) => {
    const baby = await storage.getBaby(Number(req.params.id));
    if (!baby) return res.status(404).json({ error: "Not found" });
    res.json(baby);
  });

  app.patch("/api/babies/:id", async (req, res) => {
    const parsed = insertBabySchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const baby = await storage.updateBaby(Number(req.params.id), parsed.data);
    if (!baby) return res.status(404).json({ error: "Not found" });
    res.json(baby);
  });

  app.get("/api/feedings", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const from = req.query.from ? new Date(req.query.from as string) : undefined;
    const to = req.query.to ? new Date(req.query.to as string) : undefined;
    const data = await storage.getFeedings(babyId, from, to);
    res.json(data);
  });

  app.post("/api/feedings", async (req, res) => {
    const parsed = insertFeedingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const feeding = await storage.createFeeding(parsed.data);
    res.status(201).json(feeding);
  });

  app.patch("/api/feedings/:id", async (req, res) => {
    const parsed = insertFeedingSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const feeding = await storage.updateFeeding(Number(req.params.id), parsed.data);
    if (!feeding) return res.status(404).json({ error: "Not found" });
    res.json(feeding);
  });

  app.get("/api/feedings/stats", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const todayFeedings = await storage.getFeedings(babyId, todayStart);
    const weekFeedings = await storage.getFeedings(babyId, weekAgo);
    const completedToday = todayFeedings.filter(f => f.endTime);
    const avgIntervalMs = computeAvgInterval(weekFeedings.filter(f => f.endTime).map(f => f.startTime));
    const lastFeeding = weekFeedings[0];
    res.json({
      todayCount: todayFeedings.length,
      todayTotalMl: todayFeedings.reduce((s, f) => s + (f.amountMl || 0), 0),
      avgIntervalMinutes: avgIntervalMs ? Math.round(avgIntervalMs / 60000) : null,
      lastFeeding,
      nextFeedingEstimate: lastFeeding && avgIntervalMs
        ? new Date(new Date(lastFeeding.startTime).getTime() + avgIntervalMs)
        : null,
    });
  });

  app.get("/api/sleeps", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const from = req.query.from ? new Date(req.query.from as string) : undefined;
    const to = req.query.to ? new Date(req.query.to as string) : undefined;
    const data = await storage.getSleeps(babyId, from, to);
    res.json(data);
  });

  app.post("/api/sleeps", async (req, res) => {
    const parsed = insertSleepSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const sleep = await storage.createSleep(parsed.data);
    res.status(201).json(sleep);
  });

  app.patch("/api/sleeps/:id", async (req, res) => {
    const parsed = insertSleepSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const sleep = await storage.updateSleep(Number(req.params.id), parsed.data);
    if (!sleep) return res.status(404).json({ error: "Not found" });
    res.json(sleep);
  });

  app.get("/api/sleeps/stats", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const todaySleeps = await storage.getSleeps(babyId, todayStart);
    const weekSleeps = await storage.getSleeps(babyId, weekAgo);
    const completedWeek = weekSleeps.filter(s => s.endTime);
    const totalTodayMs = todaySleeps
      .filter(s => s.endTime)
      .reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0);
    const avgSleepMs = completedWeek.length
      ? completedWeek.reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0) / completedWeek.length
      : null;
    const lastSleep = weekSleeps[0];
    res.json({
      todayCount: todaySleeps.length,
      todayTotalMinutes: Math.round(totalTodayMs / 60000),
      avgSleepMinutes: avgSleepMs ? Math.round(avgSleepMs / 60000) : null,
      lastSleep,
    });
  });

  app.delete("/api/feedings/:id", async (req, res) => {
    const deleted = await storage.deleteFeeding(Number(req.params.id));
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  });

  app.delete("/api/sleeps/:id", async (req, res) => {
    const deleted = await storage.deleteSleep(Number(req.params.id));
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  });

  app.delete("/api/diapers/:id", async (req, res) => {
    const deleted = await storage.deleteDiaper(Number(req.params.id));
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  });

  app.get("/api/diapers", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const from = req.query.from ? new Date(req.query.from as string) : undefined;
    const to = req.query.to ? new Date(req.query.to as string) : undefined;
    const data = await storage.getDiapers(babyId, from, to);
    res.json(data);
  });

  app.post("/api/diapers", async (req, res) => {
    const parsed = insertDiaperSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const diaper = await storage.createDiaper(parsed.data);
    res.status(201).json(diaper);
  });

  app.get("/api/growth", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const data = await storage.getGrowthRecords(babyId);
    res.json(data);
  });

  app.post("/api/growth", async (req, res) => {
    const parsed = insertGrowthRecordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.errors });
    const record = await storage.createGrowthRecord(parsed.data);
    res.status(201).json(record);
  });

  app.get("/api/dashboard", async (req, res) => {
    const babyId = Number(req.query.babyId);
    if (!babyId) return res.status(400).json({ error: "babyId required" });
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [baby, todayFeedings, todaySleeps, todayDiapers, weekFeedings, weekSleeps, growthData] = await Promise.all([
      storage.getBaby(babyId),
      storage.getFeedings(babyId, todayStart),
      storage.getSleeps(babyId, todayStart),
      storage.getDiapers(babyId, todayStart),
      storage.getFeedings(babyId, weekAgo),
      storage.getSleeps(babyId, weekAgo),
      storage.getGrowthRecords(babyId),
    ]);

    if (!baby) return res.status(404).json({ error: "Baby not found" });

    const totalSleepMs = todaySleeps
      .filter(s => s.endTime)
      .reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0);

    const avgFeedingIntervalMs = computeAvgInterval(weekFeedings.filter(f => f.endTime).map(f => f.startTime));
    const avgSleepMs = weekSleeps.filter(s => s.endTime).length
      ? weekSleeps.filter(s => s.endTime).reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0) / weekSleeps.filter(s => s.endTime).length
      : null;

    const lastFeeding = weekFeedings[0];
    const lastSleep = weekSleeps[0];

    res.json({
      baby,
      today: {
        feedingCount: todayFeedings.length,
        totalSleepMinutes: Math.round(totalSleepMs / 60000),
        diaperCount: todayDiapers.length,
        lastFeeding,
        lastSleep,
      },
      stats: {
        avgFeedingIntervalMinutes: avgFeedingIntervalMs ? Math.round(avgFeedingIntervalMs / 60000) : null,
        nextFeedingEstimate: lastFeeding && avgFeedingIntervalMs
          ? new Date(new Date(lastFeeding.startTime).getTime() + avgFeedingIntervalMs)
          : null,
        avgSleepMinutes: avgSleepMs ? Math.round(avgSleepMs / 60000) : null,
      },
      weekFeedings,
      weekSleeps,
      latestGrowth: growthData[0] || null,
    });
  });

  return httpServer;
}

function computeAvgInterval(timestamps: (Date | string)[]): number | null {
  if (timestamps.length < 2) return null;
  const sorted = [...timestamps].map(t => new Date(t).getTime()).sort((a, b) => a - b);
  let totalGap = 0;
  for (let i = 1; i < sorted.length; i++) {
    totalGap += sorted[i] - sorted[i - 1];
  }
  return totalGap / (sorted.length - 1);
}
