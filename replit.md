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
  hooks/
    use-baby.tsx    – BabyProvider контекст + useBaby хук для выбора ребёнка

server/
  index.ts      – Точка входа, запуск Express + Telegram бота
  routes.ts     – API эндпоинты
  storage.ts    – PostgresStorage с Drizzle ORM
  telegram.ts   – Telegram бот (polling)
  static.ts     – Подача статики в production

shared/
  schema.ts     – Drizzle схема: babies, feedings, sleeps, diapers, growth_records, baby_members
```

## Важные детали

- **BabyProvider**: React Context для выбора ребёнка. Все страницы используют `useBaby()` для получения `selectedBabyId` и передают его в API-запросы как `?babyId=X`.
- **API возвращает camelCase**: Drizzle ORM использует JS-имена полей (startTime, endTime, birthDate и т.д.), НЕ snake_case.
- **Timezone**: Asia/Yekaterinburg (UTC+5) для всех временных меток в боте.
- **Бот работает в dev и production**: ранее был ограничен только production, теперь стартует всегда.
- **Healthcheck**: `/api/health` и `/` (через static serving) отвечают 200 мгновенно.
- **Deployment**: VM target (для 24/7 бота). publicDir в .replit пока невозможно убрать через API, но сервер обрабатывает все запросы через Express.

## API

Все GET-запросы с данными требуют `?babyId=X`:
- `GET/POST /api/babies` – Список/создание профилей детей
- `GET/PATCH /api/babies/:id` – Просмотр/обновление профиля
- `GET/POST /api/feedings?babyId=X` – Кормления
- `GET/POST /api/sleeps?babyId=X` – Сны
- `GET/POST /api/diapers?babyId=X` – Подгузники
- `GET/POST /api/growth?babyId=X` – Записи роста
- `GET /api/dashboard?babyId=X` – Агрегированная статистика

## Telegram бот

Основные кнопки и команды — всё на русском.
Многопользовательский режим через `/share` + `/join КОД`.

## Переменные окружения

- `DATABASE_URL` – PostgreSQL строка подключения (авто)
- `TELEGRAM_BOT_TOKEN` – Токен бота от @BotFather
