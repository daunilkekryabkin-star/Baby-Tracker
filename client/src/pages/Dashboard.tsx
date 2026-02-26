import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { Milk, Moon, Droplets, Clock, TrendingUp, Baby } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { ru } from "date-fns/locale";
import { useBaby } from "@/hooks/use-baby";

function formatTimeAgo(dateStr: string | null | undefined) {
  if (!dateStr) return "\u2014";
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: ru });
  } catch {
    return "\u2014";
  }
}

function formatDuration(minutes: number | null | undefined) {
  if (minutes == null) return "\u2014";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m} мин`;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  isLoading,
  testId,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  isLoading: boolean;
  testId: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div data-testid={testId} className="text-2xl font-bold">
            {value}
          </div>
        )}
        {subtitle && !isLoading && (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-40 gap-2">
      <Baby className="w-8 h-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function formatBabyAge(birthDate: string): string {
  const birth = new Date(birthDate);
  const now = new Date();
  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (years === 0) {
    return `${remainingMonths} мес.`;
  }
  return `${years} г. ${remainingMonths} мес.`;
}

export default function Dashboard() {
  const { selectedBaby, selectedBabyId, isLoading: babyLoading } = useBaby();

  const { data: dashboard, isLoading: dashLoading } = useQuery<any>({
    queryKey: ["/api/dashboard", selectedBabyId],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard?babyId=${selectedBabyId}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    enabled: !!selectedBabyId,
  });

  const { data: feedings = [], isLoading: feedingsLoading } = useQuery<any[]>({
    queryKey: ["/api/feedings", selectedBabyId],
    queryFn: async () => {
      const res = await fetch(`/api/feedings?babyId=${selectedBabyId}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    enabled: !!selectedBabyId,
  });

  const { data: sleeps = [], isLoading: sleepsLoading } = useQuery<any[]>({
    queryKey: ["/api/sleeps", selectedBabyId],
    queryFn: async () => {
      const res = await fetch(`/api/sleeps?babyId=${selectedBabyId}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    enabled: !!selectedBabyId,
  });

  const { data: diapers = [], isLoading: diapersLoading } = useQuery<any[]>({
    queryKey: ["/api/diapers", selectedBabyId],
    queryFn: async () => {
      const res = await fetch(`/api/diapers?babyId=${selectedBabyId}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      return res.json();
    },
    enabled: !!selectedBabyId,
  });

  const baby = selectedBaby;
  const babyAge = baby?.birthDate ? formatBabyAge(baby.birthDate) : null;

  const todayFeedings =
    feedings?.filter((f) => {
      const d = new Date(f.startTime);
      const now = new Date();
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }) ?? [];

  const todaySleeps =
    sleeps?.filter((s) => {
      const d = new Date(s.startTime);
      const now = new Date();
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }) ?? [];

  const todayDiapers =
    diapers?.filter((d) => {
      const dt = new Date(d.time);
      const now = new Date();
      return (
        dt.getFullYear() === now.getFullYear() &&
        dt.getMonth() === now.getMonth() &&
        dt.getDate() === now.getDate()
      );
    }) ?? [];

  const lastFeeding = feedings.length > 0 ? feedings[0] : null;
  const lastSleep = sleeps?.filter((s) => s.endTime)?.[0] ?? null;

  const totalSleepMins = todaySleeps.reduce((acc, s) => {
    if (s.endTime) {
      const diff = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000;
      return acc + diff;
    }
    return acc;
  }, 0);

  const feedingBarData = Array.from({ length: 24 }, (_, h) => {
    const count = todayFeedings.filter((f) => new Date(f.startTime).getHours() === h).length;
    return { hour: `${h}:00`, count };
  }).filter((_, i) => {
    const now = new Date().getHours();
    return i <= now;
  });

  const sleepGanttData = todaySleeps.map((s, i) => {
    const start = new Date(s.startTime);
    const end = s.endTime ? new Date(s.endTime) : new Date();
    const durationMins = (end.getTime() - start.getTime()) / 60000;
    return {
      name: `Сон ${i + 1}`,
      start: start.getHours() + start.getMinutes() / 60,
      duration: durationMins / 60,
      startLabel: format(start, "HH:mm"),
    };
  });

  const intervals = feedings.length > 1
    ? feedings
        .slice(0, 10)
        .map((f, i, arr) => {
          if (i === 0) return null;
          const prev = arr[i - 1];
          const diff =
            (new Date(prev.startTime).getTime() - new Date(f.startTime).getTime()) / 60000;
          return diff > 0 ? diff : null;
        })
        .filter(Boolean) as number[]
    : [];

  const avgInterval =
    intervals.length > 0
      ? intervals.reduce((a, b) => a + b, 0) / intervals.length
      : null;

  const nextFeedingTime =
    lastFeeding && avgInterval
      ? new Date(new Date(lastFeeding.startTime).getTime() + avgInterval * 60000)
      : null;

  const completedSleeps = todaySleeps.filter((s) => s.endTime);
  const avgSleepDur =
    completedSleeps.length > 0
      ? completedSleeps.reduce((acc, s) => {
          return acc + (new Date(s.endTime!).getTime() - new Date(s.startTime).getTime()) / 60000;
        }, 0) / completedSleeps.length
      : null;

  const isLoading = babyLoading || dashLoading || feedingsLoading || sleepsLoading || diapersLoading;

  if (babyLoading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (!selectedBaby) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-6">
        <Baby className="w-12 h-12 text-muted-foreground" />
        <h2 className="text-xl font-semibold">Нет данных</h2>
        <p className="text-muted-foreground text-center">
          Начните использовать Telegram бот для отслеживания кормлений и сна.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-bold" data-testid="text-baby-name">
            {baby?.name ?? "Baby Tracker"}
          </h1>
          {babyAge && (
            <Badge variant="secondary" data-testid="text-baby-age">
              {babyAge}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">Обзор за сегодня</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Кормления"
          value={isLoading ? "\u2014" : todayFeedings.length}
          subtitle={
            lastFeeding ? `Последнее ${formatTimeAgo(lastFeeding.startTime)}` : undefined
          }
          icon={Milk}
          isLoading={isLoading}
          testId="text-feedings-count"
        />
        <StatCard
          title="Общий сон"
          value={isLoading ? "\u2014" : formatDuration(totalSleepMins)}
          subtitle={
            lastSleep
              ? `Последний сон закончился ${formatTimeAgo(lastSleep.endTime)}`
              : undefined
          }
          icon={Moon}
          isLoading={isLoading}
          testId="text-total-sleep"
        />
        <StatCard
          title="Посл. кормление"
          value={isLoading ? "\u2014" : formatTimeAgo(lastFeeding?.startTime)}
          icon={Clock}
          isLoading={isLoading}
          testId="text-last-feeding"
        />
        <StatCard
          title="Подгузники"
          value={isLoading ? "\u2014" : todayDiapers.length}
          icon={Droplets}
          isLoading={isLoading}
          testId="text-diapers-count"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Кормления по часам</CardTitle>
          </CardHeader>
          <CardContent>
            {feedingsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : feedingBarData.every((d) => d.count === 0) ? (
              <EmptyState message="Сегодня нет записей о кормлении" />
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={feedingBarData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 11 }}
                    interval={3}
                    className="text-muted-foreground"
                  />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    formatter={(value: any) => [value, "Кормлений"]}
                    labelFormatter={(label) => `Время: ${label}`}
                  />
                  <Bar
                    dataKey="count"
                    fill="hsl(var(--chart-1))"
                    radius={[3, 3, 0, 0]}
                    name="Кормления"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Периоды сна</CardTitle>
          </CardHeader>
          <CardContent>
            {sleepsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : sleepGanttData.length === 0 ? (
              <EmptyState message="Сегодня нет записей о сне" />
            ) : (
              <div className="flex flex-col gap-2" data-testid="sleep-gantt">
                {sleepGanttData.map((s, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-12 shrink-0">{s.startLabel}</span>
                    <div
                      className="h-6 rounded-md bg-chart-2 flex items-center px-2"
                      style={{ width: `${Math.max(s.duration * 40, 20)}px` }}
                      data-testid={`sleep-block-${i}`}
                    >
                      <span className="text-xs text-primary-foreground whitespace-nowrap overflow-hidden">
                        {formatDuration(s.duration * 60)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Анализ цикла кормления
            </CardTitle>
          </CardHeader>
          <CardContent>
            {feedingsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Ср. интервал</span>
                  <span className="text-sm font-medium" data-testid="text-avg-interval">
                    {avgInterval ? formatDuration(avgInterval) : "\u2014"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Следующее кормление ~</span>
                  <span className="text-sm font-medium" data-testid="text-next-feeding">
                    {nextFeedingTime ? format(nextFeedingTime, "HH:mm") : "\u2014"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Кормлений сегодня</span>
                  <span className="text-sm font-medium">{todayFeedings.length}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Moon className="w-4 h-4" />
              Анализ цикла сна
            </CardTitle>
          </CardHeader>
          <CardContent>
            {sleepsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Ср. длительность сна</span>
                  <span className="text-sm font-medium" data-testid="text-avg-sleep">
                    {avgSleepDur != null && !isNaN(avgSleepDur)
                      ? formatDuration(avgSleepDur)
                      : "\u2014"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Периодов сна сегодня</span>
                  <span className="text-sm font-medium">{todaySleeps.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Всего сна сегодня</span>
                  <span className="text-sm font-medium">{formatDuration(totalSleepMins)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Обзор за неделю</CardTitle>
        </CardHeader>
        <CardContent>
          {feedingsLoading || sleepsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <WeeklyChart feedings={feedings} sleeps={sleeps} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Подгузники за день</CardTitle>
        </CardHeader>
        <CardContent>
          {diapersLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <DiaperSummary diapers={todayDiapers} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function WeeklyChart({ feedings, sleeps }: { feedings: any[]; sleeps: any[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return d;
  });

  const dayNames = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

  const data = days.map((day) => {
    const dayFeedings = feedings.filter((f) => {
      const fd = new Date(f.startTime);
      return (
        fd.getFullYear() === day.getFullYear() &&
        fd.getMonth() === day.getMonth() &&
        fd.getDate() === day.getDate()
      );
    });
    const daySleeps = sleeps.filter((s) => {
      const sd = new Date(s.startTime);
      return (
        sd.getFullYear() === day.getFullYear() &&
        sd.getMonth() === day.getMonth() &&
        sd.getDate() === day.getDate()
      );
    });
    const sleepHrs = daySleeps.reduce((acc, s) => {
      if (s.endTime) {
        return (
          acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000
        );
      }
      return acc;
    }, 0);
    return {
      day: dayNames[day.getDay()],
      feedings: dayFeedings.length,
      sleepHrs: Math.round(sleepHrs * 10) / 10,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
        <YAxis yAxisId="left" tick={{ fontSize: 12 }} allowDecimals={false} />
        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend />
        <Line
          yAxisId="left"
          type="monotone"
          dataKey="feedings"
          stroke="hsl(var(--chart-1))"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="Кормления"
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="sleepHrs"
          stroke="hsl(var(--chart-2))"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="Сон (ч)"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function DiaperSummary({ diapers }: { diapers: any[] }) {
  const wet = diapers.filter((d) => d.type === "wet" || d.type === "both").length;
  const dirty = diapers.filter((d) => d.type === "dirty" || d.type === "both").length;

  if (diapers.length === 0) {
    return (
      <div className="flex items-center justify-center h-12">
        <p className="text-sm text-muted-foreground">Сегодня нет записей</p>
      </div>
    );
  }

  return (
    <div className="flex gap-6 flex-wrap">
      <div className="flex items-center gap-2">
        <Droplets className="w-4 h-4 text-chart-2" />
        <span className="text-sm text-muted-foreground">Мокрых:</span>
        <span className="text-sm font-medium" data-testid="text-wet-diapers">
          {wet}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Droplets className="w-4 h-4 text-chart-3" />
        <span className="text-sm text-muted-foreground">Грязных:</span>
        <span className="text-sm font-medium" data-testid="text-dirty-diapers">
          {dirty}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Всего:</span>
        <span className="text-sm font-medium" data-testid="text-total-diapers">
          {diapers.length}
        </span>
      </div>
    </div>
  );
}
