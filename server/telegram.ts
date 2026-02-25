import TelegramBot from "node-telegram-bot-api";
import { storage } from "./storage";
import { log } from "./index";

const pendingFeedings: Map<string, number> = new Map();
const pendingSleeps: Map<string, number> = new Map();

export function setupTelegramBot(): TelegramBot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    log("TELEGRAM_BOT_TOKEN not set, bot disabled", "telegram");
    return null;
  }

  const bot = new TelegramBot(token, { polling: true });
  log("Telegram bot started", "telegram");

  async function getOrCreateBaby(chatId: string, chatName?: string) {
    let baby = await storage.getBabyByTelegramChatId(chatId);
    if (!baby) {
      baby = await storage.createBaby({
        telegramChatId: chatId,
        name: chatName || "Baby",
        birthDate: new Date().toISOString().split("T")[0],
      });
    }
    return baby;
  }

  bot.onText(/\/start/, async (msg) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId, "Baby");
    bot.sendMessage(chatId,
      `Welcome to Baby Tracker!\n\nTracking: ${baby.name}\n\nCommands:\n/feed_start - Start feeding\n/feed_stop - Stop feeding\n/sleep_start - Baby fell asleep\n/wake_up - Baby woke up\n/diaper - Log diaper change\n/today - Today's summary\n/stats - Weekly stats\n/help - Show this help`
    );
  });

  bot.onText(/\/help/, async (msg) => {
    const chatId = String(msg.chat.id);
    bot.sendMessage(chatId,
      `Baby Tracker Commands:\n\n/feed_start [type] - Start feeding (breast_left/breast_right/formula/pumped)\n/feed_stop [ml] - Stop feeding (optionally specify ml)\n/sleep_start [location] - Baby fell asleep (crib/stroller/arms/other)\n/wake_up - Baby woke up\n/diaper [type] - Log diaper (wet/dirty/both)\n/today - Today's summary\n/stats - Weekly stats\n/help - Show this message`
    );
  });

  bot.onText(/\/feed_start(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const typeArg = match?.[1]?.trim() || "breast_left";
    const validTypes = ["breast_left", "breast_right", "formula", "pumped"];
    const type = validTypes.includes(typeArg) ? typeArg : "breast_left";
    const feeding = await storage.createFeeding({
      babyId: baby.id,
      startTime: new Date(),
      type,
    });
    pendingFeedings.set(chatId, feeding.id);
    bot.sendMessage(chatId, `Feeding started (${type}). Use /feed_stop when done.`);
  });

  bot.onText(/\/feed_stop(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const feedingId = pendingFeedings.get(chatId);
    if (!feedingId) {
      return bot.sendMessage(chatId, "No active feeding. Use /feed_start first.");
    }
    const amountArg = match?.[1]?.trim();
    const amountMl = amountArg ? parseInt(amountArg) : undefined;
    await storage.updateFeeding(feedingId, {
      endTime: new Date(),
      ...(amountMl && !isNaN(amountMl) ? { amountMl } : {}),
    });
    pendingFeedings.delete(chatId);
    bot.sendMessage(chatId, `Feeding ended.${amountMl ? ` Amount: ${amountMl}ml` : ""}`);
  });

  bot.onText(/\/sleep_start(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const locationArg = match?.[1]?.trim() || "crib";
    const validLocations = ["crib", "stroller", "arms", "other"];
    const location = validLocations.includes(locationArg) ? locationArg : "crib";
    const sleep = await storage.createSleep({
      babyId: baby.id,
      startTime: new Date(),
      location,
    });
    pendingSleeps.set(chatId, sleep.id);
    bot.sendMessage(chatId, `Sleep started (${location}). Use /wake_up when baby wakes.`);
  });

  bot.onText(/\/wake_up/, async (msg) => {
    const chatId = String(msg.chat.id);
    const sleepId = pendingSleeps.get(chatId);
    if (!sleepId) {
      return bot.sendMessage(chatId, "No active sleep recorded. Use /sleep_start first.");
    }
    const sleep = await storage.getSleep(sleepId);
    await storage.updateSleep(sleepId, { endTime: new Date() });
    pendingSleeps.delete(chatId);
    if (sleep) {
      const durationMs = new Date().getTime() - new Date(sleep.startTime).getTime();
      const durationMin = Math.round(durationMs / 60000);
      bot.sendMessage(chatId, `Baby woke up! Sleep duration: ${durationMin} minutes.`);
    } else {
      bot.sendMessage(chatId, "Sleep ended.");
    }
  });

  bot.onText(/\/diaper(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const typeArg = match?.[1]?.trim() || "wet";
    const validTypes = ["wet", "dirty", "both"];
    const type = validTypes.includes(typeArg) ? typeArg : "wet";
    await storage.createDiaper({
      babyId: baby.id,
      time: new Date(),
      type,
    });
    bot.sendMessage(chatId, `Diaper change logged (${type}).`);
  });

  bot.onText(/\/today/, async (msg) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [todayFeedings, todaySleeps, todayDiapers] = await Promise.all([
      storage.getFeedings(baby.id, todayStart),
      storage.getSleeps(baby.id, todayStart),
      storage.getDiapers(baby.id, todayStart),
    ]);
    const totalSleepMs = todaySleeps
      .filter(s => s.endTime)
      .reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0);
    const totalMl = todayFeedings.reduce((s, f) => s + (f.amountMl || 0), 0);
    bot.sendMessage(chatId,
      `Today's summary for ${baby.name}:\n` +
      `Feedings: ${todayFeedings.length}${totalMl > 0 ? ` (${totalMl}ml total)` : ""}\n` +
      `Sleep: ${Math.round(totalSleepMs / 60000)} minutes\n` +
      `Diapers: ${todayDiapers.length}`
    );
  });

  bot.onText(/\/stats/, async (msg) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [weekFeedings, weekSleeps] = await Promise.all([
      storage.getFeedings(baby.id, weekAgo),
      storage.getSleeps(baby.id, weekAgo),
    ]);
    const completedSleeps = weekSleeps.filter(s => s.endTime);
    const avgSleepMin = completedSleeps.length
      ? Math.round(completedSleeps.reduce((s, sleep) => s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()), 0) / completedSleeps.length / 60000)
      : 0;
    const feedingsPerDay = Math.round(weekFeedings.length / 7 * 10) / 10;
    bot.sendMessage(chatId,
      `Weekly stats for ${baby.name}:\n` +
      `Total feedings: ${weekFeedings.length} (~${feedingsPerDay}/day)\n` +
      `Total sleeps: ${weekSleeps.length}\n` +
      `Avg sleep duration: ${avgSleepMin} minutes`
    );
  });

  bot.on("polling_error", (error) => {
    log(`Polling error: ${error.message}`, "telegram");
  });

  return bot;
}
