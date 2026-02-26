import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Milk, Moon, Droplets, Baby } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useBaby } from "@/hooks/use-baby";

const PAGE_SIZE = 20;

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

function formatDuration(start: string, end: string | null) {
  if (!end) return "в процессе";
  const diff = (new Date(end).getTime() - new Date(start).getTime()) / 60000;
  const h = Math.floor(diff / 60);
  const m = Math.round(diff % 60);
  if (h === 0) return `${m} мин`;
  return `${h} ч ${m} мин`;
}

function formatDate(dateStr: string) {
  return format(new Date(dateStr), "d MMM, HH:mm", { locale: ru });
}

function formatTime(dateStr: string) {
  return format(new Date(dateStr), "HH:mm");
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <Baby className="w-10 h-10 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function FeedingRow({ feeding, index }: { feeding: any; index: number }) {
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-feeding-${feeding.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Milk className="w-4 h-4 text-chart-1 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">
            {typeLabels[feeding.type] ?? feeding.type ?? "Кормление"}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatDate(feeding.startTime)}
            {feeding.endTime && ` \u2014 ${formatTime(feeding.endTime)}`}
          </div>
          {feeding.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{feeding.notes}</div>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <Badge variant="secondary" data-testid={`badge-feeding-type-${feeding.id ?? index}`}>
          {typeLabels[feeding.type] ?? feeding.type ?? "\u2014"}
        </Badge>
        {feeding.amountMl && (
          <span className="text-xs text-muted-foreground">{feeding.amountMl} мл</span>
        )}
        <span className="text-xs text-muted-foreground">
          {formatDuration(feeding.startTime, feeding.endTime)}
        </span>
      </div>
    </div>
  );
}

function SleepRow({ sleep, index }: { sleep: any; index: number }) {
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-sleep-${sleep.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Moon className="w-4 h-4 text-chart-2 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">Сон</div>
          <div className="text-xs text-muted-foreground">
            {formatDate(sleep.startTime)}
            {sleep.endTime && ` \u2014 ${formatTime(sleep.endTime)}`}
          </div>
          {sleep.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{sleep.notes}</div>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        {sleep.location && (
          <Badge variant="secondary" data-testid={`badge-sleep-location-${sleep.id ?? index}`}>
            {locationLabels[sleep.location] ?? sleep.location}
          </Badge>
        )}
        <span className="text-xs text-muted-foreground">
          {formatDuration(sleep.startTime, sleep.endTime)}
        </span>
      </div>
    </div>
  );
}

function DiaperRow({ diaper, index }: { diaper: any; index: number }) {
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-diaper-${diaper.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Droplets className="w-4 h-4 text-chart-3 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">
            {diaperLabels[diaper.type] ?? "Подгузник"}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatDate(diaper.time)}
          </div>
          {diaper.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{diaper.notes}</div>
          )}
        </div>
      </div>
      <Badge variant="secondary" data-testid={`badge-diaper-type-${diaper.id ?? index}`}>
        {diaperLabels[diaper.type] ?? diaper.type}
      </Badge>
    </div>
  );
}

function PaginatedList<T>({
  items,
  renderItem,
  emptyMessage,
  isLoading,
}: {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  emptyMessage: string;
  isLoading: boolean;
}) {
  const [page, setPage] = useState(0);
  const totalPages = Math.ceil(items.length / PAGE_SIZE);
  const pageItems = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div>
      <div className="px-4">
        {pageItems.map((item, i) => renderItem(item, page * PAGE_SIZE + i))}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-4 border-t gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            data-testid="button-prev-page"
          >
            Назад
          </Button>
          <span className="text-sm text-muted-foreground" data-testid="text-page-info">
            {page + 1} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            data-testid="button-next-page"
          >
            Далее
          </Button>
        </div>
      )}
    </div>
  );
}

export default function History() {
  const { selectedBabyId } = useBaby();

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

  const sortedFeedings = [...feedings].sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  );

  const sortedSleeps = [...sleeps].sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  );

  const sortedDiapers = [...diapers].sort(
    (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">История</h1>
        <p className="text-sm text-muted-foreground">Полный журнал событий</p>
      </div>

      <Tabs defaultValue="feedings">
        <TabsList data-testid="tabs-history">
          <TabsTrigger value="feedings" data-testid="tab-feedings">
            Кормления ({feedings.length})
          </TabsTrigger>
          <TabsTrigger value="sleeps" data-testid="tab-sleeps">
            Сон ({sleeps.length})
          </TabsTrigger>
          <TabsTrigger value="diapers" data-testid="tab-diapers">
            Подгузники ({diapers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="feedings" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Журнал кормлений</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedFeedings}
                renderItem={(f, i) => <FeedingRow key={f.id ?? i} feeding={f} index={i} />}
                emptyMessage="Записей о кормлении пока нет"
                isLoading={feedingsLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sleeps" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Журнал сна</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedSleeps}
                renderItem={(s, i) => <SleepRow key={s.id ?? i} sleep={s} index={i} />}
                emptyMessage="Записей о сне пока нет"
                isLoading={sleepsLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="diapers" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Журнал подгузников</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedDiapers}
                renderItem={(d, i) => <DiaperRow key={d.id ?? i} diaper={d} index={i} />}
                emptyMessage="Записей о подгузниках пока нет"
                isLoading={diapersLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
