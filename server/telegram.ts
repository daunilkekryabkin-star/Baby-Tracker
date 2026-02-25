import TelegramBot from "node-telegram-bot-api";
import { storage } from "./storage";
import { log } from "./index";

const pendingFeedings: Map<string, number> = new Map();
const pendingSleeps: Map<string, number> = new Map();

const typeLabels: Record<string, string> = {
  breast_left: "Левая грудь",
  breast_right: "Правая грудь",
  formula: "Смесь",
  pumped: "Сцеженное",
};

const locationLabels: Record<string, string> = {
  crib: "Кроватка",
  stroller: "Коляска",
  arms: "На руках",
  other: "Другое",
};

const diaperLabels: Record<string, string> = {
  wet: "Мокрый",
  dirty: "Грязный",
  both: "Мокрый + грязный",
};

function mainKeyboard() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: "Начать кормление" }, { text: "Завершить кормление" }],
        [{ text: "Уснул(а)" }, { text: "Проснулся(ась)" }],
        [{ text: "Подгузник" }, { text: "Сводка за день" }],
        [{ text: "Статистика" }, { text: "Помощь" }],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };
}

function feedTypeKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Левая грудь", callback_data: "feed_breast_left" },
          { text: "Правая грудь", callback_data: "feed_breast_right" },
        ],
        [
          { text: "Смесь", callback_data: "feed_formula" },
          { text: "Сцеженное", callback_data: "feed_pumped" },
        ],
      ],
    },
  };
}

function sleepLocationKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Кроватка", callback_data: "sleep_crib" },
          { text: "Коляска", callback_data: "sleep_stroller" },
        ],
        [
          { text: "На руках", callback_data: "sleep_arms" },
          { text: "Другое", callback_data: "sleep_other" },
        ],
      ],
    },
  };
}

function diaperTypeKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Мокрый", callback_data: "diaper_wet" },
          { text: "Грязный", callback_data: "diaper_dirty" },
          { text: "Оба", callback_data: "diaper_both" },
        ],
      ],
    },
  };
}

function feedStopKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Без объёма", callback_data: "feedstop_0" },
        ],
        [
          { text: "30 мл", callback_data: "feedstop_30" },
          { text: "60 мл", callback_data: "feedstop_60" },
          { text: "90 мл", callback_data: "feedstop_90" },
        ],
        [
          { text: "120 мл", callback_data: "feedstop_120" },
          { text: "150 мл", callback_data: "feedstop_150" },
          { text: "180 мл", callback_data: "feedstop_180" },
        ],
      ],
    },
  };
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m} мин`;
}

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
        name: chatName || "Малыш",
        birthDate: new Date().toISOString().split("T")[0],
      });
    }
    return baby;
  }

  bot.onText(/\/start/, async (msg) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId, "Малыш");
    bot.sendMessage(
      chatId,
      `Добро пожаловать в Baby Tracker!\n\nОтслеживаю: ${baby.name}\n\nИспользуйте кнопки внизу для быстрого доступа к функциям.`,
      mainKeyboard()
    );
  });

  bot.onText(/\/help/, async (msg) => {
    sendHelp(String(msg.chat.id));
  });

  function sendHelp(chatId: string) {
    bot.sendMessage(
      chatId,
      "Команды Baby Tracker:\n\n" +
      "Начать кормление — выбрать тип и начать отсчёт\n" +
      "Завершить кормление — остановить и указать объём (мл)\n" +
      "Уснул(а) — отметить начало сна\n" +
      "Проснулся(ась) — отметить пробуждение\n" +
      "Подгузник — записать смену подгузника\n" +
      "Сводка за день — итоги сегодняшнего дня\n" +
      "Статистика — данные за неделю\n\n" +
      "Также доступны команды:\n" +
      "/feed_start — начать кормление\n" +
      "/feed_stop — завершить кормление\n" +
      "/sleep_start — уснул(а)\n" +
      "/wake_up — проснулся(ась)\n" +
      "/diaper — подгузник\n" +
      "/today — сводка\n" +
      "/stats — статистика",
      mainKeyboard()
    );
  }

  bot.on("message", async (msg) => {
    const chatId = String(msg.chat.id);
    const text = msg.text?.trim();
    if (!text || text.startsWith("/")) return;

    switch (text) {
      case "Начать кормление":
        bot.sendMessage(chatId, "Выберите тип кормления:", feedTypeKeyboard());
        break;
      case "Завершить кормление":
        await handleFeedStop(chatId);
        break;
      case "Уснул(а)":
        bot.sendMessage(chatId, "Где малыш засыпает?", sleepLocationKeyboard());
        break;
      case "Проснулся(ась)":
        await handleWakeUp(chatId);
        break;
      case "Подгузник":
        bot.sendMessage(chatId, "Тип подгузника:", diaperTypeKeyboard());
        break;
      case "Сводка за день":
        await handleToday(chatId);
        break;
      case "Статистика":
        await handleStats(chatId);
        break;
      case "Помощь":
        sendHelp(chatId);
        break;
    }
  });

  bot.on("callback_query", async (query) => {
    const chatId = String(query.message?.chat.id);
    const data = query.data;
    if (!chatId || !data) return;

    await bot.answerCallbackQuery(query.id);

    if (data.startsWith("feed_")) {
      const type = data.replace("feed_", "");
      const baby = await getOrCreateBaby(chatId);
      const feeding = await storage.createFeeding({
        babyId: baby.id,
        startTime: new Date(),
        type,
      });
      pendingFeedings.set(chatId, feeding.id);
      bot.sendMessage(
        chatId,
        `Кормление начато (${typeLabels[type] || type}).\n\nНажмите «Завершить кормление» когда закончите.`,
        mainKeyboard()
      );
    } else if (data.startsWith("sleep_")) {
      const location = data.replace("sleep_", "");
      const baby = await getOrCreateBaby(chatId);
      const sleep = await storage.createSleep({
        babyId: baby.id,
        startTime: new Date(),
        location,
      });
      pendingSleeps.set(chatId, sleep.id);
      bot.sendMessage(
        chatId,
        `Сон начался (${locationLabels[location] || location}).\n\nНажмите «Проснулся(ась)» когда малыш проснётся.`,
        mainKeyboard()
      );
    } else if (data.startsWith("diaper_")) {
      const type = data.replace("diaper_", "");
      const baby = await getOrCreateBaby(chatId);
      await storage.createDiaper({
        babyId: baby.id,
        time: new Date(),
        type,
      });
      bot.sendMessage(chatId, `Подгузник записан (${diaperLabels[type] || type}).`, mainKeyboard());
    } else if (data.startsWith("feedstop_")) {
      const ml = parseInt(data.replace("feedstop_", ""));
      const feedingId = pendingFeedings.get(chatId);
      if (!feedingId) {
        bot.sendMessage(chatId, "Нет активного кормления.", mainKeyboard());
        return;
      }
      const feeding = await storage.getFeeding(feedingId);
      await storage.updateFeeding(feedingId, {
        endTime: new Date(),
        ...(ml > 0 ? { amountMl: ml } : {}),
      });
      pendingFeedings.delete(chatId);
      const durationMs = feeding
        ? new Date().getTime() - new Date(feeding.startTime).getTime()
        : 0;
      const durationMin = Math.round(durationMs / 60000);
      let text = `Кормление завершено!\nДлительность: ${formatMinutes(durationMin)}`;
      if (ml > 0) text += `\nОбъём: ${ml} мл`;
      bot.sendMessage(chatId, text, mainKeyboard());
    }
  });

  bot.onText(/\/feed_start(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const typeArg = match?.[1]?.trim();
    if (typeArg && ["breast_left", "breast_right", "formula", "pumped"].includes(typeArg)) {
      const baby = await getOrCreateBaby(chatId);
      const feeding = await storage.createFeeding({
        babyId: baby.id,
        startTime: new Date(),
        type: typeArg,
      });
      pendingFeedings.set(chatId, feeding.id);
      bot.sendMessage(chatId, `Кормление начато (${typeLabels[typeArg]}).`, mainKeyboard());
    } else {
      bot.sendMessage(chatId, "Выберите тип кормления:", feedTypeKeyboard());
    }
  });

  bot.onText(/\/feed_stop(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const amountArg = match?.[1]?.trim();
    if (amountArg && !isNaN(parseInt(amountArg))) {
      const feedingId = pendingFeedings.get(chatId);
      if (!feedingId) {
        return bot.sendMessage(chatId, "Нет активного кормления. Сначала нажмите «Начать кормление».", mainKeyboard());
      }
      const ml = parseInt(amountArg);
      await storage.updateFeeding(feedingId, {
        endTime: new Date(),
        ...(ml > 0 ? { amountMl: ml } : {}),
      });
      pendingFeedings.delete(chatId);
      bot.sendMessage(chatId, `Кормление завершено.${ml > 0 ? ` Объём: ${ml} мл` : ""}`, mainKeyboard());
    } else {
      await handleFeedStop(chatId);
    }
  });

  async function handleFeedStop(chatId: string) {
    const feedingId = pendingFeedings.get(chatId);
    if (!feedingId) {
      bot.sendMessage(chatId, "Нет активного кормления. Сначала нажмите «Начать кормление».", mainKeyboard());
      return;
    }
    bot.sendMessage(chatId, "Укажите объём кормления:", feedStopKeyboard());
  }

  bot.onText(/\/sleep_start(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const locArg = match?.[1]?.trim();
    if (locArg && ["crib", "stroller", "arms", "other"].includes(locArg)) {
      const baby = await getOrCreateBaby(chatId);
      const sleep = await storage.createSleep({
        babyId: baby.id,
        startTime: new Date(),
        location: locArg,
      });
      pendingSleeps.set(chatId, sleep.id);
      bot.sendMessage(chatId, `Сон начался (${locationLabels[locArg]}).`, mainKeyboard());
    } else {
      bot.sendMessage(chatId, "Где малыш засыпает?", sleepLocationKeyboard());
    }
  });

  bot.onText(/\/wake_up/, async (msg) => {
    await handleWakeUp(String(msg.chat.id));
  });

  async function handleWakeUp(chatId: string) {
    const sleepId = pendingSleeps.get(chatId);
    if (!sleepId) {
      bot.sendMessage(chatId, "Нет активного сна. Сначала нажмите «Уснул(а)».", mainKeyboard());
      return;
    }
    const sleep = await storage.getSleep(sleepId);
    await storage.updateSleep(sleepId, { endTime: new Date() });
    pendingSleeps.delete(chatId);
    if (sleep) {
      const durationMs = new Date().getTime() - new Date(sleep.startTime).getTime();
      const durationMin = Math.round(durationMs / 60000);
      bot.sendMessage(chatId, `Малыш проснулся!\nДлительность сна: ${formatMinutes(durationMin)}`, mainKeyboard());
    } else {
      bot.sendMessage(chatId, "Сон завершён.", mainKeyboard());
    }
  }

  bot.onText(/\/diaper(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const typeArg = match?.[1]?.trim();
    if (typeArg && ["wet", "dirty", "both"].includes(typeArg)) {
      const baby = await getOrCreateBaby(chatId);
      await storage.createDiaper({
        babyId: baby.id,
        time: new Date(),
        type: typeArg,
      });
      bot.sendMessage(chatId, `Подгузник записан (${diaperLabels[typeArg]}).`, mainKeyboard());
    } else {
      bot.sendMessage(chatId, "Тип подгузника:", diaperTypeKeyboard());
    }
  });

  bot.onText(/\/today/, async (msg) => {
    await handleToday(String(msg.chat.id));
  });

  async function handleToday(chatId: string) {
    const baby = await getOrCreateBaby(chatId);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [todayFeedings, todaySleeps, todayDiapers] = await Promise.all([
      storage.getFeedings(baby.id, todayStart),
      storage.getSleeps(baby.id, todayStart),
      storage.getDiapers(baby.id, todayStart),
    ]);
    const totalSleepMs = todaySleeps
      .filter((s) => s.endTime)
      .reduce(
        (s, sleep) =>
          s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()),
        0
      );
    const totalMl = todayFeedings.reduce((s, f) => s + (f.amountMl || 0), 0);
    const sleepMin = Math.round(totalSleepMs / 60000);

    const wetCount = todayDiapers.filter((d) => d.type === "wet" || d.type === "both").length;
    const dirtyCount = todayDiapers.filter((d) => d.type === "dirty" || d.type === "both").length;

    bot.sendMessage(
      chatId,
      `Сводка за сегодня (${baby.name}):\n\n` +
      `Кормления: ${todayFeedings.length}${totalMl > 0 ? ` (${totalMl} мл)` : ""}\n` +
      `Сон: ${formatMinutes(sleepMin)} (${todaySleeps.length} периодов)\n` +
      `Подгузники: ${todayDiapers.length} (мокрых: ${wetCount}, грязных: ${dirtyCount})`,
      mainKeyboard()
    );
  }

  bot.onText(/\/stats/, async (msg) => {
    await handleStats(String(msg.chat.id));
  });

  async function handleStats(chatId: string) {
    const baby = await getOrCreateBaby(chatId);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [weekFeedings, weekSleeps, weekDiapers] = await Promise.all([
      storage.getFeedings(baby.id, weekAgo),
      storage.getSleeps(baby.id, weekAgo),
      storage.getDiapers(baby.id, weekAgo),
    ]);
    const completedSleeps = weekSleeps.filter((s) => s.endTime);
    const avgSleepMin = completedSleeps.length
      ? Math.round(
          completedSleeps.reduce(
            (s, sleep) =>
              s + (new Date(sleep.endTime!).getTime() - new Date(sleep.startTime).getTime()),
            0
          ) /
            completedSleeps.length /
            60000
        )
      : 0;
    const feedingsPerDay = Math.round((weekFeedings.length / 7) * 10) / 10;
    const diapersPerDay = Math.round((weekDiapers.length / 7) * 10) / 10;

    const completedFeedings = weekFeedings.filter((f) => f.endTime);
    const avgFeedMin = completedFeedings.length
      ? Math.round(
          completedFeedings.reduce(
            (s, f) =>
              s + (new Date(f.endTime!).getTime() - new Date(f.startTime).getTime()),
            0
          ) /
            completedFeedings.length /
            60000
        )
      : 0;

    const feedIntervals: number[] = [];
    for (let i = 1; i < weekFeedings.length; i++) {
      const diff =
        (new Date(weekFeedings[i - 1].startTime).getTime() -
          new Date(weekFeedings[i].startTime).getTime()) /
        60000;
      if (diff > 0) feedIntervals.push(diff);
    }
    const avgInterval =
      feedIntervals.length > 0
        ? Math.round(feedIntervals.reduce((a, b) => a + b, 0) / feedIntervals.length)
        : 0;

    bot.sendMessage(
      chatId,
      `Статистика за неделю (${baby.name}):\n\n` +
      `Кормления: ${weekFeedings.length} (~${feedingsPerDay}/день)\n` +
      `Ср. длительность кормления: ${formatMinutes(avgFeedMin)}\n` +
      `Ср. интервал между кормлениями: ${formatMinutes(avgInterval)}\n\n` +
      `Сон: ${weekSleeps.length} периодов\n` +
      `Ср. длительность сна: ${formatMinutes(avgSleepMin)}\n\n` +
      `Подгузники: ${weekDiapers.length} (~${diapersPerDay}/день)`,
      mainKeyboard()
    );
  }

  bot.on("polling_error", (error) => {
    log(`Polling error: ${error.message}`, "telegram");
  });

  return bot;
}
