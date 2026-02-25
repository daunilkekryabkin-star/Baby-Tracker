import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Milk, Moon, Droplets, Baby } from "lucide-react";
import { format } from "date-fns";

const PAGE_SIZE = 20;

function formatDuration(start: string, end: string | null) {
  if (!end) return "ongoing";
  const diff = (new Date(end).getTime() - new Date(start).getTime()) / 60000;
  const h = Math.floor(diff / 60);
  const m = Math.round(diff % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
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
  const typeLabels: Record<string, string> = {
    breast_left: "Left Breast",
    breast_right: "Right Breast",
    formula: "Formula",
    pumped: "Pumped",
  };
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-feeding-${feeding.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Milk className="w-4 h-4 text-chart-1 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">
            {typeLabels[feeding.type] ?? feeding.type ?? "Feeding"}
          </div>
          <div className="text-xs text-muted-foreground">
            {format(new Date(feeding.start_time), "MMM d, h:mm a")}
            {feeding.end_time && ` — ${format(new Date(feeding.end_time), "h:mm a")}`}
          </div>
          {feeding.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{feeding.notes}</div>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <Badge variant="secondary" data-testid={`badge-feeding-type-${feeding.id ?? index}`}>
          {typeLabels[feeding.type] ?? feeding.type ?? "—"}
        </Badge>
        {feeding.amount_ml && (
          <span className="text-xs text-muted-foreground">{feeding.amount_ml} ml</span>
        )}
        <span className="text-xs text-muted-foreground">
          {formatDuration(feeding.start_time, feeding.end_time)}
        </span>
      </div>
    </div>
  );
}

function SleepRow({ sleep, index }: { sleep: any; index: number }) {
  const locationLabels: Record<string, string> = {
    crib: "Crib",
    stroller: "Stroller",
    arms: "Arms",
    other: "Other",
  };
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-sleep-${sleep.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Moon className="w-4 h-4 text-chart-2 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">Sleep</div>
          <div className="text-xs text-muted-foreground">
            {format(new Date(sleep.start_time), "MMM d, h:mm a")}
            {sleep.end_time && ` — ${format(new Date(sleep.end_time), "h:mm a")}`}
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
          {formatDuration(sleep.start_time, sleep.end_time)}
        </span>
      </div>
    </div>
  );
}

function DiaperRow({ diaper, index }: { diaper: any; index: number }) {
  const typeLabels: Record<string, string> = {
    wet: "Wet",
    dirty: "Dirty",
    both: "Wet + Dirty",
  };
  return (
    <div
      className="flex items-start justify-between gap-4 py-3 border-b last:border-0"
      data-testid={`row-diaper-${diaper.id ?? index}`}
    >
      <div className="flex items-center gap-3">
        <Droplets className="w-4 h-4 text-chart-3 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-medium">
            {typeLabels[diaper.type] ?? "Diaper"}
          </div>
          <div className="text-xs text-muted-foreground">
            {format(new Date(diaper.time), "MMM d, h:mm a")}
          </div>
          {diaper.notes && (
            <div className="text-xs text-muted-foreground mt-0.5">{diaper.notes}</div>
          )}
        </div>
      </div>
      <Badge variant="secondary" data-testid={`badge-diaper-type-${diaper.id ?? index}`}>
        {typeLabels[diaper.type] ?? diaper.type}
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
            Previous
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
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

export default function History() {
  const { data: feedings = [], isLoading: feedingsLoading } = useQuery<any[]>({
    queryKey: ["/api/feedings"],
  });

  const { data: sleeps = [], isLoading: sleepsLoading } = useQuery<any[]>({
    queryKey: ["/api/sleeps"],
  });

  const { data: diapers = [], isLoading: diapersLoading } = useQuery<any[]>({
    queryKey: ["/api/diapers"],
  });

  const sortedFeedings = [...feedings].sort(
    (a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
  );

  const sortedSleeps = [...sleeps].sort(
    (a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
  );

  const sortedDiapers = [...diapers].sort(
    (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">History</h1>
        <p className="text-sm text-muted-foreground">Full event log</p>
      </div>

      <Tabs defaultValue="feedings">
        <TabsList data-testid="tabs-history">
          <TabsTrigger value="feedings" data-testid="tab-feedings">
            Feedings ({feedings.length})
          </TabsTrigger>
          <TabsTrigger value="sleeps" data-testid="tab-sleeps">
            Sleeps ({sleeps.length})
          </TabsTrigger>
          <TabsTrigger value="diapers" data-testid="tab-diapers">
            Diapers ({diapers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="feedings" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Feeding Log</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedFeedings}
                renderItem={(f, i) => <FeedingRow key={f.id ?? i} feeding={f} index={i} />}
                emptyMessage="No feedings recorded yet"
                isLoading={feedingsLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sleeps" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sleep Log</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedSleeps}
                renderItem={(s, i) => <SleepRow key={s.id ?? i} sleep={s} index={i} />}
                emptyMessage="No sleep periods recorded yet"
                isLoading={sleepsLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="diapers" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Diaper Log</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <PaginatedList
                items={sortedDiapers}
                renderItem={(d, i) => <DiaperRow key={d.id ?? i} diaper={d} index={i} />}
                emptyMessage="No diapers recorded yet"
                isLoading={diapersLoading}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
