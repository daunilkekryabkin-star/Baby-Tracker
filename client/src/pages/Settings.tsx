import { useQuery, useMutation } from "@tanstack/react-query";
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

const babySchema = z.object({
  name: z.string().min(1, "Name is required"),
  birth_date: z.string().min(1, "Birth date is required"),
  telegram_chat_id: z.string().optional(),
});

type BabyFormValues = z.infer<typeof babySchema>;

export default function Settings() {
  const { toast } = useToast();
  const { data: babies = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/babies"],
  });

  const baby = babies[0];

  const form = useForm<BabyFormValues>({
    resolver: zodResolver(babySchema),
    defaultValues: {
      name: "",
      birth_date: "",
      telegram_chat_id: "",
    },
    values: baby
      ? {
          name: baby.name ?? "",
          birth_date: baby.birth_date ? baby.birth_date.slice(0, 10) : "",
          telegram_chat_id: baby.telegram_chat_id ?? "",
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
      toast({ title: "Settings saved successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to save settings", description: err.message, variant: "destructive" });
    },
  });

  function onSubmit(data: BabyFormValues) {
    updateMutation.mutate(data);
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage baby profile and preferences</p>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Baby className="w-4 h-4" />
            Baby Profile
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
                      <FormLabel>Baby Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter baby name"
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
                  name="birth_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Birth Date</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          data-testid="input-birth-date"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telegram_chat_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telegram Chat ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. 123456789"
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
                    {updateMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base">Telegram Bot</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Use the Telegram bot to track feedings and sleep on the go. Set your Telegram Chat ID above to link your account.
            </p>
            <div className="flex flex-col gap-2">
              <div className="text-sm font-medium">Available Commands</div>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { cmd: "/start", desc: "Get started with the bot" },
                  { cmd: "/feed_start", desc: "Start a feeding session" },
                  { cmd: "/feed_stop", desc: "End the feeding session" },
                  { cmd: "/sleep_start", desc: "Mark sleep start" },
                  { cmd: "/wake_up", desc: "Mark wake up time" },
                  { cmd: "/diaper", desc: "Log a diaper change" },
                  { cmd: "/today", desc: "See today's summary" },
                  { cmd: "/stats", desc: "View statistics" },
                  { cmd: "/help", desc: "Show all commands" },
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
