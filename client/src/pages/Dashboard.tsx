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

function formatTimeAgo(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return "—";
  }
}

function formatDuration(minutes: number | null | undefined) {
  if (minutes == null) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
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

export default function Dashboard() {
  const { data: dashboard, isLoading: dashLoading } = useQuery<any>({
    queryKey: ["/api/dashboard"],
  });

  const { data: feedings, isLoading: feedingsLoading } = useQuery<any[]>({
    queryKey: ["/api/feedings"],
  });

  const { data: sleeps, isLoading: sleepsLoading } = useQuery<any[]>({
    queryKey: ["/api/sleeps"],
  });

  const { data: diapers, isLoading: diapersLoading } = useQuery<any[]>({
    queryKey: ["/api/diapers"],
  });

  const { data: babies } = useQuery<any[]>({
    queryKey: ["/api/babies"],
  });

  const baby = babies?.[0];
  const babyAge = baby?.birth_date
    ? formatDistanceToNow(new Date(baby.birth_date))
    : null;

  const todayFeedings = feedings?.filter((f) => {
    const d = new Date(f.start_time);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }) ?? [];

  const todaySleeps = sleeps?.filter((s) => {
    const d = new Date(s.start_time);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }) ?? [];

  const todayDiapers = diapers?.filter((d) => {
    const dt = new Date(d.time);
    const now = new Date();
    return (
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate()
    );
  }) ?? [];

  const lastFeeding = feedings?.slice(-1)[0];
  const lastSleep = sleeps?.filter((s) => s.end_time).slice(-1)[0];

  const totalSleepMins = todaySleeps.reduce((acc, s) => {
    if (s.end_time) {
      const diff = (new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 60000;
      return acc + diff;
    }
    return acc;
  }, 0);

  const feedingBarData = Array.from({ length: 24 }, (_, h) => {
    const count = todayFeedings.filter((f) => new Date(f.start_time).getHours() === h).length;
    return { hour: `${h}:00`, count };
  }).filter((_, i) => {
    const now = new Date().getHours();
    return i <= now;
  });

  const sleepGanttData = todaySleeps.map((s, i) => {
    const start = new Date(s.start_time);
    const end = s.end_time ? new Date(s.end_time) : new Date();
    const durationMins = (end.getTime() - start.getTime()) / 60000;
    return {
      name: `Sleep ${i + 1}`,
      start: start.getHours() + start.getMinutes() / 60,
      duration: durationMins / 60,
      startLabel: format(start, "h:mm a"),
    };
  });

  const intervals = feedings
    ? feedings
        .slice(-10)
        .map((f, i, arr) => {
          if (i === 0) return null;
          const prev = arr[i - 1];
          const diff = (new Date(f.start_time).getTime() - new Date(prev.start_time).getTime()) / 60000;
          return diff;
        })
        .filter(Boolean)
    : [];

  const avgInterval =
    intervals.length > 0
      ? intervals.reduce((a: any, b: any) => a + b, 0) / intervals.length
      : null;

  const nextFeedingTime =
    lastFeeding && avgInterval
      ? new Date(new Date(lastFeeding.start_time).getTime() + avgInterval * 60000)
      : null;

  const avgSleepDur =
    todaySleeps.length > 0
      ? todaySleeps.reduce((acc, s) => {
          if (s.end_time) {
            return acc + (new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 60000;
          }
          return acc;
        }, 0) / todaySleeps.filter((s) => s.end_time).length
      : null;

  const isLoading = dashLoading || feedingsLoading || sleepsLoading || diapersLoading;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-bold" data-testid="text-baby-name">
            {baby?.name ?? "Baby Dashboard"}
          </h1>
          {babyAge && (
            <Badge variant="secondary" data-testid="text-baby-age">
              {babyAge} old
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">Today's overview</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Feedings Today"
          value={isLoading ? "—" : todayFeedings.length}
          subtitle={lastFeeding ? `Last ${formatTimeAgo(lastFeeding.start_time)}` : undefined}
          icon={Milk}
          isLoading={isLoading}
          testId="text-feedings-count"
        />
        <StatCard
          title="Total Sleep"
          value={isLoading ? "—" : formatDuration(totalSleepMins)}
          subtitle={lastSleep ? `Last sleep ended ${formatTimeAgo(lastSleep.end_time)}` : undefined}
          icon={Moon}
          isLoading={isLoading}
          testId="text-total-sleep"
        />
        <StatCard
          title="Last Feeding"
          value={isLoading ? "—" : formatTimeAgo(lastFeeding?.start_time)}
          icon={Clock}
          isLoading={isLoading}
          testId="text-last-feeding"
        />
        <StatCard
          title="Diapers Today"
          value={isLoading ? "—" : todayDiapers.length}
          icon={Droplets}
          isLoading={isLoading}
          testId="text-diapers-count"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Feeding Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            {feedingsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : feedingBarData.every((d) => d.count === 0) ? (
              <EmptyState message="No feedings recorded today" />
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
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} name="Feedings" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sleep Periods Today</CardTitle>
          </CardHeader>
          <CardContent>
            {sleepsLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : sleepGanttData.length === 0 ? (
              <EmptyState message="No sleep periods recorded today" />
            ) : (
              <div className="flex flex-col gap-2" data-testid="sleep-gantt">
                {sleepGanttData.map((s, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-16 shrink-0">{s.startLabel}</span>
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
              Feeding Cycle Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            {feedingsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Avg. interval</span>
                  <span className="text-sm font-medium" data-testid="text-avg-interval">
                    {avgInterval ? formatDuration(avgInterval) : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Next feeding ~</span>
                  <span className="text-sm font-medium" data-testid="text-next-feeding">
                    {nextFeedingTime ? format(nextFeedingTime, "h:mm a") : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total feedings today</span>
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
              Sleep Cycle Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            {sleepsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Avg. sleep duration</span>
                  <span className="text-sm font-medium" data-testid="text-avg-sleep">
                    {avgSleepDur != null && !isNaN(avgSleepDur) ? formatDuration(avgSleepDur) : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Sleep periods today</span>
                  <span className="text-sm font-medium">{todaySleeps.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total sleep today</span>
                  <span className="text-sm font-medium">{formatDuration(totalSleepMins)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weekly Overview</CardTitle>
        </CardHeader>
        <CardContent>
          {feedingsLoading || sleepsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <WeeklyChart feedings={feedings ?? []} sleeps={sleeps ?? []} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Diaper Summary</CardTitle>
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

  const data = days.map((day) => {
    const dayFeedings = feedings.filter((f) => {
      const fd = new Date(f.start_time);
      return (
        fd.getFullYear() === day.getFullYear() &&
        fd.getMonth() === day.getMonth() &&
        fd.getDate() === day.getDate()
      );
    });
    const daySleeps = sleeps.filter((s) => {
      const sd = new Date(s.start_time);
      return (
        sd.getFullYear() === day.getFullYear() &&
        sd.getMonth() === day.getMonth() &&
        sd.getDate() === day.getDate()
      );
    });
    const sleepHrs = daySleeps.reduce((acc, s) => {
      if (s.end_time) {
        return acc + (new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 3600000;
      }
      return acc;
    }, 0);
    return {
      day: format(day, "EEE"),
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
          name="Feedings"
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="sleepHrs"
          stroke="hsl(var(--chart-2))"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="Sleep (hrs)"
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
        <p className="text-sm text-muted-foreground">No diapers recorded today</p>
      </div>
    );
  }

  return (
    <div className="flex gap-6 flex-wrap">
      <div className="flex items-center gap-2">
        <Droplets className="w-4 h-4 text-chart-2" />
        <span className="text-sm text-muted-foreground">Wet:</span>
        <span className="text-sm font-medium" data-testid="text-wet-diapers">{wet}</span>
      </div>
      <div className="flex items-center gap-2">
        <Droplets className="w-4 h-4 text-chart-3" />
        <span className="text-sm text-muted-foreground">Dirty:</span>
        <span className="text-sm font-medium" data-testid="text-dirty-diapers">{dirty}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Total:</span>
        <span className="text-sm font-medium" data-testid="text-total-diapers">{diapers.length}</span>
      </div>
    </div>
  );
}
