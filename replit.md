# Baby Tracker

Telegram-бот + веб-дашборд для отслеживания кормлений, сна и развития ребёнка.

## Стек

- **Backend**: Express + TypeScript + Drizzle ORM + PostgreSQL
- **Frontend**: React + Vite + TanStack Query + Recharts + Shadcn UI
- **Bot**: node-telegram-bot-api (polling)

## Архитектура

```
client/src/
  pages/
    Dashboard.tsx   – Главный дашборд с графиками и статистикой
    History.tsx     – История кормлений, снов, подгузников
    Growth.tsx      – График роста (вес, рост, окружность головы)
    Settings.tsx    – Настройки профиля ребёнка
  components/
    app-sidebar.tsx  – Боковая навигация
    ThemeToggle.tsx  – Переключатель тёмной/светлой темы

server/
  index.ts      – Точка входа, запуск Express + Telegram бота
  routes.ts     – API эндпоинты (/api/babies, /api/feedings, /api/sleeps, /api/diapers, /api/growth, /api/dashboard)
  storage.ts    – PostgresStorage с Drizzle ORM
  telegram.ts   – Telegram бот (polling)

shared/
  schema.ts     – Drizzle схема: babies, feedings, sleeps, diapers, growth_records, baby_members
```

## API

- `GET/POST /api/babies` – Список/создание профилей детей
- `GET/PATCH /api/babies/:id` – Просмотр/обновление профиля
- `GET/POST /api/feedings` – Кормления (с фильтрацией по дате)
- `DELETE /api/feedings/:id` – Удаление кормления
- `GET /api/feedings/stats` – Статистика кормлений
- `GET/POST /api/sleeps` – Сны
- `DELETE /api/sleeps/:id` – Удаление сна
- `GET /api/sleeps/stats` – Статистика сна
- `GET/POST /api/diapers` – Подгузники
- `DELETE /api/diapers/:id` – Удаление подгузника
- `GET/POST /api/growth` – Записи роста
- `GET /api/dashboard?babyId=` – Агрегированная статистика для дашборда

## Telegram бот

Основные команды:
- `/start` – Приветствие и создание профиля
- `/feed_start [тип]` – Начало кормления (breast_left/breast_right/formula/pumped)
- `/feed_stop [мл]` – Конец кормления (опционально — количество мл)
- `/sleep_start [место]` – Ребёнок заснул (crib/stroller/arms/other)
- `/wake_up` – Ребёнок проснулся
- `/diaper [тип]` – Смена подгузника (wet/dirty/both)
- `/today` – Сводка за сегодня
- `/stats` – Статистика за неделю

Совместный доступ:
- `/share` – Получить код для подключения второго родителя
- `/join КОД` – Подключиться к ребёнку по коду

Управление данными:
- `/rename ИМЯ` – Переименовать ребёнка
- `/reset_day` – Сбросить все записи за сегодня (с подтверждением)
- Кнопка «📝 Записи» – Просмотр последних записей с возможностью удаления
- Кнопка «❌ Отменить» после каждого действия

Клавиатура: 8 кнопок в 4 строки (кормление, сон, подгузник, сводка, статистика, записи).
Inline-клавиатуры: выбор типа кормления, места сна, типа подгузника, объёма в мл.

## Многопользовательский режим

Таблица `baby_members` связывает несколько telegram chat ID с одним ребёнком.
Один родитель делает `/share` → код. Второй `/join КОД` → подключается.
`getBabyByTelegramChatId()` проверяет и babies.telegramChatId, и baby_members.

## Переменные окружения

- `DATABASE_URL` – PostgreSQL строка подключения (авто)
- `TELEGRAM_BOT_TOKEN` – Токен бота от @BotFather

## Запуск

```
npm run dev
```
