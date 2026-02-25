import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { TrendingUp, Baby } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <Baby className="w-10 h-10 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export default function Growth() {
  const { data: growth = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/growth"],
  });

  const sorted = [...growth].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const chartData = sorted.map((r) => ({
    date: format(new Date(r.date), "d MMM", { locale: ru }),
    weight: r.weight_g ? r.weight_g / 1000 : null,
    height: r.height_cm ?? null,
    head: r.head_cm ?? null,
  }));

  const latest = sorted[sorted.length - 1];

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Рост и развитие</h1>
        <p className="text-sm text-muted-foreground">
          Отслеживание веса, роста и окружности головы
        </p>
      </div>

      {latest && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Последний вес
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-latest-weight">
                {latest.weight_g ? `${(latest.weight_g / 1000).toFixed(2)} кг` : "\u2014"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(latest.date), "d MMMM yyyy", { locale: ru })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Последний рост
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-latest-height">
                {latest.height_cm ? `${latest.height_cm} см` : "\u2014"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(latest.date), "d MMMM yyyy", { locale: ru })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Окр. головы
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-latest-head">
                {latest.head_cm ? `${latest.head_cm} см` : "\u2014"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {format(new Date(latest.date), "d MMMM yyyy", { locale: ru })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Записей
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-growth-records">
                {growth.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">всего измерений</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Динамика веса
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : chartData.length === 0 ? (
            <EmptyState message="Записей о росте пока нет" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  label={{
                    value: "кг",
                    angle: -90,
                    position: "insideLeft",
                    style: { fontSize: 11 },
                  }}
                />
                <Tooltip formatter={(value: any) => [`${value} кг`, "Вес"]} />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Вес (кг)"
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Рост и окружность головы</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : chartData.length === 0 ? (
            <EmptyState message="Записей о росте пока нет" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  label={{
                    value: "см",
                    angle: -90,
                    position: "insideLeft",
                    style: { fontSize: 11 },
                  }}
                />
                <Tooltip formatter={(value: any, name: string) => [`${value} см`, name]} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="height"
                  stroke="hsl(var(--chart-2))"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Рост (см)"
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="head"
                  stroke="hsl(var(--chart-3))"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Голова (см)"
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Все записи</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <EmptyState message="Записей о росте пока нет" />
          ) : (
            <div className="flex flex-col">
              {[...sorted].reverse().map((r, i) => (
                <div
                  key={r.id ?? i}
                  className="flex items-center justify-between py-3 border-b last:border-0 gap-4 flex-wrap"
                  data-testid={`row-growth-${r.id ?? i}`}
                >
                  <div>
                    <div className="text-sm font-medium">
                      {format(new Date(r.date), "d MMMM yyyy", { locale: ru })}
                    </div>
                    {r.notes && (
                      <div className="text-xs text-muted-foreground">{r.notes}</div>
                    )}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {r.weight_g && (
                      <Badge variant="secondary" data-testid={`badge-weight-${r.id ?? i}`}>
                        {(r.weight_g / 1000).toFixed(2)} кг
                      </Badge>
                    )}
                    {r.height_cm && (
                      <Badge variant="secondary" data-testid={`badge-height-${r.id ?? i}`}>
                        {r.height_cm} см
                      </Badge>
                    )}
                    {r.head_cm && (
                      <Badge variant="secondary" data-testid={`badge-head-${r.id ?? i}`}>
                        Голова: {r.head_cm} см
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
