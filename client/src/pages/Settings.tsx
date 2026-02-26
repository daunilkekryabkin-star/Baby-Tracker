import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Baby, Save } from "lucide-react";
import { useBaby } from "@/hooks/use-baby";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const babySchema = z.object({
  name: z.string().min(1, "Имя обязательно"),
  birthDate: z.string().min(1, "Дата рождения обязательна"),
  telegramChatId: z.string().optional(),
});

type BabyFormValues = z.infer<typeof babySchema>;

export default function Settings() {
  const { toast } = useToast();
  const { babies, selectedBaby, selectedBabyId, setSelectedBabyId, isLoading } = useBaby();

  const baby = selectedBaby;

  const form = useForm<BabyFormValues>({
    resolver: zodResolver(babySchema),
    defaultValues: {
      name: "",
      birthDate: "",
      telegramChatId: "",
    },
    values: baby
      ? {
          name: baby.name ?? "",
          birthDate: baby.birthDate ? baby.birthDate.slice(0, 10) : "",
          telegramChatId: baby.telegramChatId ?? "",
        }
      : undefined,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: BabyFormValues) => {
      if (baby) {
        return apiRequest("PATCH", `/api/babies/${baby.id}`, data);
      } else {
        return apiRequest("POST", "/api/babies", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/babies"] });
      toast({ title: "Настройки сохранены" });
    },
    onError: (err: Error) => {
      toast({
        title: "Ошибка сохранения",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  function onSubmit(data: BabyFormValues) {
    updateMutation.mutate(data);
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Настройки</h1>
        <p className="text-sm text-muted-foreground">Профиль ребёнка и параметры</p>
      </div>

      {babies.length > 1 && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base">Выбор ребёнка</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              value={String(selectedBabyId ?? "")}
              onValueChange={(v) => setSelectedBabyId(Number(v))}
            >
              <SelectTrigger data-testid="select-baby">
                <SelectValue placeholder="Выберите ребёнка" />
              </SelectTrigger>
              <SelectContent>
                {babies.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)} data-testid={`option-baby-${b.id}`}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Baby className="w-4 h-4" />
            Профиль ребёнка
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Имя ребёнка</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Введите имя"
                          data-testid="input-baby-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="birthDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Дата рождения</FormLabel>
                      <FormControl>
                        <Input type="date" data-testid="input-birth-date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telegramChatId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telegram Chat ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="например 123456789"
                          data-testid="input-telegram-chat-id"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={updateMutation.isPending}
                    data-testid="button-save-settings"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {updateMutation.isPending ? "Сохранение..." : "Сохранить"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base">Telegram бот</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Используйте Telegram бот для отслеживания кормлений и сна на ходу.
            </p>
            <div className="flex flex-col gap-2">
              <div className="text-sm font-medium">Доступные команды</div>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { cmd: "/start", desc: "Начало работы с ботом" },
                  { cmd: "/feed_start", desc: "Начать кормление" },
                  { cmd: "/feed_stop", desc: "Завершить кормление" },
                  { cmd: "/sleep_start", desc: "Отметить начало сна" },
                  { cmd: "/wake_up", desc: "Отметить пробуждение" },
                  { cmd: "/diaper", desc: "Записать смену подгузника" },
                  { cmd: "/today", desc: "Сводка за сегодня" },
                  { cmd: "/stats", desc: "Статистика за неделю" },
                  { cmd: "/share", desc: "Код для подключения второго родителя" },
                  { cmd: "/join", desc: "Подключиться к ребёнку по коду" },
                  { cmd: "/rename", desc: "Переименовать ребёнка" },
                  { cmd: "/reset_day", desc: "Сбросить все записи за сегодня" },
                  { cmd: "/help", desc: "Список команд" },
                ].map(({ cmd, desc }) => (
                  <div
                    key={cmd}
                    className="flex items-center gap-3"
                    data-testid={`row-command-${cmd.replace("/", "")}`}
                  >
                    <code className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-md shrink-0">
                      {cmd}
                    </code>
                    <span className="text-sm text-muted-foreground">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
