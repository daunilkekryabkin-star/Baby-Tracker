import TelegramBot from "node-telegram-bot-api";
import { storage } from "./storage";
import { log } from "./index";
import crypto from "crypto";

const pendingFeedings: Map<string, number> = new Map();
const pendingSleeps: Map<string, number> = new Map();
const shareCodes: Map<string, { babyId: number; expiresAt: number }> = new Map();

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
        [{ text: "🍼 Кормление" }, { text: "🛑 Стоп кормление" }],
        [{ text: "😴 Уснул(а)" }, { text: "☀️ Проснулся(ась)" }],
        [{ text: "🧷 Подгузник" }, { text: "📋 Сводка" }],
        [{ text: "📊 Статистика" }, { text: "📝 Записи" }],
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
        [{ text: "Без объёма", callback_data: "feedstop_0" }],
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

function undoKeyboard(type: string, id: number) {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: "❌ Отменить", callback_data: `undo_${type}_${id}` }],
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

function formatTime(date: Date): string {
  return date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Yekaterinburg" });
}

function generateShareCode(): string {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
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
      `Добро пожаловать в Baby Tracker! 👶\n\nОтслеживаю: ${baby.name}\n\n` +
      `Используйте кнопки внизу для быстрого доступа.\n\n` +
      `Чтобы подключить второго родителя, используйте /share`,
      mainKeyboard()
    );
  });

  bot.onText(/\/help/, async (msg) => {
    sendHelp(String(msg.chat.id));
  });

  function sendHelp(chatId: string) {
    bot.sendMessage(
      chatId,
      "📖 Команды Baby Tracker:\n\n" +
      "🍼 Кормление — начать кормление\n" +
      "🛑 Стоп кормление — завершить кормление\n" +
      "😴 Уснул(а) — отметить начало сна\n" +
      "☀️ Проснулся(ась) — отметить пробуждение\n" +
      "🧷 Подгузник — записать подгузник\n" +
      "📋 Сводка — итоги дня\n" +
      "📊 Статистика — данные за неделю\n" +
      "📝 Записи — последние записи с возможностью удаления\n\n" +
      "👨‍👩‍👧 Совместный доступ:\n" +
      "/share — получить код для подключения\n" +
      "/join КОД — подключиться к ребёнку\n\n" +
      "🗑 Управление данными:\n" +
      "/reset_day — сбросить все записи за сегодня\n" +
      "/rename ИМЯ — переименовать ребёнка",
      mainKeyboard()
    );
  }

  bot.on("message", async (msg) => {
    const chatId = String(msg.chat.id);
    const text = msg.text?.trim();
    if (!text || text.startsWith("/")) return;

    switch (text) {
      case "🍼 Кормление":
        bot.sendMessage(chatId, "Выберите тип кормления:", feedTypeKeyboard());
        break;
      case "🛑 Стоп кормление":
        await handleFeedStop(chatId);
        break;
      case "😴 Уснул(а)":
        bot.sendMessage(chatId, "Где малыш засыпает?", sleepLocationKeyboard());
        break;
      case "☀️ Проснулся(ась)":
        await handleWakeUp(chatId);
        break;
      case "🧷 Подгузник":
        bot.sendMessage(chatId, "Тип подгузника:", diaperTypeKeyboard());
        break;
      case "📋 Сводка":
        await handleToday(chatId);
        break;
      case "📊 Статистика":
        await handleStats(chatId);
        break;
      case "📝 Записи":
        await handleRecentEntries(chatId);
        break;
      case "Помощь":
        sendHelp(chatId);
        break;
    }
  });

  bot.on("callback_query", async (query) => {
    const chatId = String(query.message?.chat.id);
    const msgId = query.message?.message_id;
    const data = query.data;
    if (!chatId || !data) return;

    try { await bot.answerCallbackQuery(query.id); } catch {}

    try {

    if (data.startsWith("feed_")) {
      const type = data.replace("feed_", "");
      const baby = await getOrCreateBaby(chatId);
      const feeding = await storage.createFeeding({
        babyId: baby.id,
        startTime: new Date(),
        type,
      });
      pendingFeedings.set(chatId, feeding.id);
      if (msgId) {
        try { await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: msgId }); } catch {}
      }
      bot.sendMessage(
        chatId,
        `🍼 Кормление начато (${typeLabels[type] || type}) в ${formatTime(new Date())}.\n\nНажмите «🛑 Стоп кормление» когда закончите.`,
        undoKeyboard("feeding", feeding.id)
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
      if (msgId) {
        try { await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: msgId }); } catch {}
      }
      bot.sendMessage(
        chatId,
        `😴 Сон начался (${locationLabels[location] || location}) в ${formatTime(new Date())}.\n\nНажмите «☀️ Проснулся(ась)» когда малыш проснётся.`,
        undoKeyboard("sleep", sleep.id)
      );
    } else if (data.startsWith("diaper_")) {
      const type = data.replace("diaper_", "");
      const baby = await getOrCreateBaby(chatId);
      const diaper = await storage.createDiaper({
        babyId: baby.id,
        time: new Date(),
        type,
      });
      if (msgId) {
        try { await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: msgId }); } catch {}
      }
      bot.sendMessage(
        chatId,
        `🧷 Подгузник записан (${diaperLabels[type] || type}) в ${formatTime(new Date())}.`,
        undoKeyboard("diaper", diaper.id)
      );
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
      if (msgId) {
        try { await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: msgId }); } catch {}
      }
      const durationMs = feeding
        ? new Date().getTime() - new Date(feeding.startTime).getTime()
        : 0;
      const durationMin = Math.round(durationMs / 60000);
      let text = `✅ Кормление завершено!\nДлительность: ${formatMinutes(durationMin)}`;
      if (ml > 0) text += `\nОбъём: ${ml} мл`;
      bot.sendMessage(chatId, text, mainKeyboard());
    } else if (data.startsWith("undo_")) {
      await handleUndo(chatId, data, msgId);
    } else if (data.startsWith("del_")) {
      await handleDelete(chatId, data, msgId);
    } else if (data === "reset_day_confirm") {
      await handleResetDayConfirm(chatId, msgId);
    } else if (data === "reset_day_cancel") {
      if (msgId) {
        try { await bot.editMessageText("Сброс отменён.", { chat_id: chatId, message_id: msgId }); } catch {}
      }
    }

    } catch (err: any) {
      log(`Callback error: ${err.message}`, "telegram");
    }
  });

  async function handleUndo(chatId: string, data: string, msgId?: number) {
    const parts = data.split("_");
    const type = parts[1];
    const id = parseInt(parts[2]);
    if (isNaN(id)) return;

    let deleted = false;
    let label = "";
    if (type === "feeding") {
      deleted = await storage.deleteFeeding(id);
      label = "Кормление";
      if (pendingFeedings.get(chatId) === id) pendingFeedings.delete(chatId);
    } else if (type === "sleep") {
      deleted = await storage.deleteSleep(id);
      label = "Сон";
      if (pendingSleeps.get(chatId) === id) pendingSleeps.delete(chatId);
    } else if (type === "diaper") {
      deleted = await storage.deleteDiaper(id);
      label = "Подгузник";
    }

    if (msgId) {
      try {
        await bot.editMessageText(
          deleted ? `❌ ${label} отменён(а).` : `Запись не найдена.`,
          { chat_id: chatId, message_id: msgId }
        );
      } catch {}
    }
  }

  async function handleDelete(chatId: string, data: string, msgId?: number) {
    const parts = data.split("_");
    const type = parts[1];
    const id = parseInt(parts[2]);
    if (isNaN(id)) return;

    let deleted = false;
    let label = "";
    if (type === "feeding") {
      deleted = await storage.deleteFeeding(id);
      label = "Кормление";
    } else if (type === "sleep") {
      deleted = await storage.deleteSleep(id);
      label = "Сон";
    } else if (type === "diaper") {
      deleted = await storage.deleteDiaper(id);
      label = "Подгузник";
    }

    if (deleted) {
      await handleRecentEntries(chatId);
      if (msgId) {
        try { await bot.editMessageText(`🗑 ${label} удалён(а).`, { chat_id: chatId, message_id: msgId }); } catch {}
      }
    }
  }

  async function handleRecentEntries(chatId: string) {
    const baby = await getOrCreateBaby(chatId);
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [recentFeedings, recentSleeps, recentDiapers] = await Promise.all([
      storage.getFeedings(baby.id, dayAgo),
      storage.getSleeps(baby.id, dayAgo),
      storage.getDiapers(baby.id, dayAgo),
    ]);

    type Entry = { time: Date; label: string; type: string; id: number };
    const entries: Entry[] = [];

    for (const f of recentFeedings.slice(0, 5)) {
      const dur = f.endTime
        ? formatMinutes(Math.round((new Date(f.endTime).getTime() - new Date(f.startTime).getTime()) / 60000))
        : "в процессе";
      entries.push({
        time: new Date(f.startTime),
        label: `🍼 ${typeLabels[f.type] || f.type} (${dur}${f.amountMl ? `, ${f.amountMl}мл` : ""})`,
        type: "feeding",
        id: f.id,
      });
    }
    for (const s of recentSleeps.slice(0, 5)) {
      const dur = s.endTime
        ? formatMinutes(Math.round((new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000))
        : "спит";
      entries.push({
        time: new Date(s.startTime),
        label: `😴 ${locationLabels[s.location || "other"] || "Сон"} (${dur})`,
        type: "sleep",
        id: s.id,
      });
    }
    for (const d of recentDiapers.slice(0, 5)) {
      entries.push({
        time: new Date(d.time),
        label: `🧷 ${diaperLabels[d.type] || d.type}`,
        type: "diaper",
        id: d.id,
      });
    }

    entries.sort((a, b) => b.time.getTime() - a.time.getTime());
    const top = entries.slice(0, 8);

    if (top.length === 0) {
      bot.sendMessage(chatId, "Нет записей за последние 24 часа.", mainKeyboard());
      return;
    }

    let text = "📝 Последние записи (нажмите 🗑 для удаления):\n\n";
    const inlineButtons: { text: string; callback_data: string }[][] = [];

    for (const entry of top) {
      text += `${formatTime(entry.time)} — ${entry.label}\n`;
      inlineButtons.push([
        { text: `🗑 ${formatTime(entry.time)} ${entry.label.substring(0, 25)}`, callback_data: `del_${entry.type}_${entry.id}` },
      ]);
    }

    bot.sendMessage(chatId, text, {
      reply_markup: { inline_keyboard: inlineButtons },
    });
  }

  bot.onText(/\/share/, async (msg) => {
    const chatId = String(msg.chat.id);
    const baby = await getOrCreateBaby(chatId);
    const code = generateShareCode();
    shareCodes.set(code, { babyId: baby.id, expiresAt: Date.now() + 30 * 60 * 1000 });

    bot.sendMessage(
      chatId,
      `👨‍👩‍👧 Код для подключения: ${code}\n\n` +
      `Передайте этот код второму родителю.\n` +
      `Второй родитель должен написать боту:\n/join ${code}\n\n` +
      `⏰ Код действителен 30 минут.`,
      mainKeyboard()
    );
  });

  bot.onText(/\/join (.+)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const code = match?.[1]?.trim().toUpperCase();
    if (!code) {
      bot.sendMessage(chatId, "Укажите код: /join КОД", mainKeyboard());
      return;
    }

    const shareData = shareCodes.get(code);
    if (!shareData || shareData.expiresAt < Date.now()) {
      shareCodes.delete(code!);
      bot.sendMessage(chatId, "❌ Код не найден или истёк. Попросите создать новый через /share.", mainKeyboard());
      return;
    }

    const existingMember = await storage.getBabyMemberByChatId(chatId);
    const existingBaby = await storage.getBabyByTelegramChatId(chatId);
    if (existingBaby && existingBaby.id === shareData.babyId) {
      bot.sendMessage(chatId, "Вы уже отслеживаете этого ребёнка.", mainKeyboard());
      return;
    }
    if (existingMember && existingMember.babyId === shareData.babyId) {
      bot.sendMessage(chatId, "Вы уже подключены к этому ребёнку.", mainKeyboard());
      return;
    }

    await storage.createBabyMember({
      babyId: shareData.babyId,
      telegramChatId: chatId,
      role: "parent",
    });

    shareCodes.delete(code);
    const baby = await storage.getBaby(shareData.babyId);
    bot.sendMessage(
      chatId,
      `✅ Вы подключены к ребёнку: ${baby?.name || "Малыш"}\n\n` +
      `Теперь оба родителя могут записывать и просматривать данные.`,
      mainKeyboard()
    );
  });

  bot.onText(/\/rename (.+)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const newName = match?.[1]?.trim();
    if (!newName) {
      bot.sendMessage(chatId, "Укажите имя: /rename Имя", mainKeyboard());
      return;
    }
    const baby = await getOrCreateBaby(chatId);
    await storage.updateBaby(baby.id, { name: newName });
    bot.sendMessage(chatId, `✅ Имя изменено на: ${newName}`, mainKeyboard());
  });

  bot.onText(/\/reset_day/, async (msg) => {
    const chatId = String(msg.chat.id);
    bot.sendMessage(
      chatId,
      "⚠️ Удалить ВСЕ записи за сегодня?\n\nЭто действие нельзя отменить.",
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✅ Да, удалить", callback_data: "reset_day_confirm" },
              { text: "❌ Отмена", callback_data: "reset_day_cancel" },
            ],
          ],
        },
      }
    );
  });

  async function handleResetDayConfirm(chatId: string, msgId?: number) {
    const baby = await getOrCreateBaby(chatId);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [deletedF, deletedS, deletedD] = await Promise.all([
      storage.deleteFeedingsByBabyAndDate(baby.id, todayStart),
      storage.deleteSleepsByBabyAndDate(baby.id, todayStart),
      storage.deleteDiapersByBabyAndDate(baby.id, todayStart),
    ]);

    pendingFeedings.delete(chatId);
    pendingSleeps.delete(chatId);

    const total = deletedF + deletedS + deletedD;
    const text = `🗑 Удалено записей за сегодня: ${total}\n(кормлений: ${deletedF}, снов: ${deletedS}, подгузников: ${deletedD})`;

    if (msgId) {
      try { await bot.editMessageText(text, { chat_id: chatId, message_id: msgId }); } catch {}
    } else {
      bot.sendMessage(chatId, text, mainKeyboard());
    }
  }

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
      bot.sendMessage(
        chatId,
        `🍼 Кормление начато (${typeLabels[typeArg]}) в ${formatTime(new Date())}.`,
        undoKeyboard("feeding", feeding.id)
      );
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
        return bot.sendMessage(chatId, "Нет активного кормления.", mainKeyboard());
      }
      const ml = parseInt(amountArg);
      await storage.updateFeeding(feedingId, {
        endTime: new Date(),
        ...(ml > 0 ? { amountMl: ml } : {}),
      });
      pendingFeedings.delete(chatId);
      bot.sendMessage(chatId, `✅ Кормление завершено.${ml > 0 ? ` Объём: ${ml} мл` : ""}`, mainKeyboard());
    } else {
      await handleFeedStop(chatId);
    }
  });

  async function handleFeedStop(chatId: string) {
    const feedingId = pendingFeedings.get(chatId);
    if (!feedingId) {
      bot.sendMessage(chatId, "Нет активного кормления. Сначала нажмите «🍼 Кормление».", mainKeyboard());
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
      bot.sendMessage(
        chatId,
        `😴 Сон начался (${locationLabels[locArg]}) в ${formatTime(new Date())}.`,
        undoKeyboard("sleep", sleep.id)
      );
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
      bot.sendMessage(chatId, "Нет активного сна. Сначала нажмите «😴 Уснул(а)».", mainKeyboard());
      return;
    }
    const sleep = await storage.getSleep(sleepId);
    await storage.updateSleep(sleepId, { endTime: new Date() });
    pendingSleeps.delete(chatId);
    if (sleep) {
      const durationMs = new Date().getTime() - new Date(sleep.startTime).getTime();
      const durationMin = Math.round(durationMs / 60000);
      bot.sendMessage(chatId, `☀️ Малыш проснулся!\nДлительность сна: ${formatMinutes(durationMin)}`, mainKeyboard());
    } else {
      bot.sendMessage(chatId, "☀️ Сон завершён.", mainKeyboard());
    }
  }

  bot.onText(/\/diaper(.*)/, async (msg, match) => {
    const chatId = String(msg.chat.id);
    const typeArg = match?.[1]?.trim();
    if (typeArg && ["wet", "dirty", "both"].includes(typeArg)) {
      const baby = await getOrCreateBaby(chatId);
      const diaper = await storage.createDiaper({
        babyId: baby.id,
        time: new Date(),
        type: typeArg,
      });
      bot.sendMessage(
        chatId,
        `🧷 Подгузник записан (${diaperLabels[typeArg]}) в ${formatTime(new Date())}.`,
        undoKeyboard("diaper", diaper.id)
      );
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

    const currentlyFeeding = pendingFeedings.has(chatId);
    const currentlySleeping = pendingSleeps.has(chatId);
    let statusLine = "";
    if (currentlyFeeding) statusLine += "\n⏳ Кормление в процессе";
    if (currentlySleeping) statusLine += "\n💤 Сон в процессе";

    bot.sendMessage(
      chatId,
      `📋 Сводка за сегодня (${baby.name}):\n\n` +
      `🍼 Кормления: ${todayFeedings.length}${totalMl > 0 ? ` (${totalMl} мл)` : ""}\n` +
      `😴 Сон: ${formatMinutes(sleepMin)} (${todaySleeps.length} периодов)\n` +
      `🧷 Подгузники: ${todayDiapers.length} (мокрых: ${wetCount}, грязных: ${dirtyCount})` +
      statusLine,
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
      `📊 Статистика за неделю (${baby.name}):\n\n` +
      `🍼 Кормления: ${weekFeedings.length} (~${feedingsPerDay}/день)\n` +
      `   Ср. длительность: ${formatMinutes(avgFeedMin)}\n` +
      `   Ср. интервал: ${formatMinutes(avgInterval)}\n\n` +
      `😴 Сон: ${weekSleeps.length} периодов\n` +
      `   Ср. длительность: ${formatMinutes(avgSleepMin)}\n\n` +
      `🧷 Подгузники: ${weekDiapers.length} (~${diapersPerDay}/день)`,
      mainKeyboard()
    );
  }

  bot.on("polling_error", (error) => {
    log(`Polling error: ${error.message}`, "telegram");
  });

  bot.on("error", (error) => {
    log(`Bot error: ${error.message}`, "telegram");
  });

  process.on("unhandledRejection", (reason: any) => {
    log(`Unhandled rejection: ${reason?.message || reason}`, "telegram");
  });

  return bot;
}
