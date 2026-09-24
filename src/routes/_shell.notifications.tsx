import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Bell, CheckCheck, Clock } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { notificationService } from "@/services/notificationService";
import { PageHeader } from "@/components/app/PageHeader";
import { fmtDateTime, SelectField } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/_shell/notifications")({
  head: () => ({ meta: [{ title: "Notifications — GISS Portal" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("all");

  const {
    data: notifications,
    loading,
    refresh,
  } = useLiveData(() => notificationService.list(user?.role), [user?.role]);

  async function handleMarkRead(id: string) {
    await notificationService.markRead(id, true);
    refresh();
  }

  async function handleMarkAll() {
    await notificationService.markAllRead(user?.role);
    toast.success("All notifications marked as read");
    refresh();
  }

  const rows = (notifications ?? []).filter((n) => {
    if (filter === "unread") return !n.read;
    if (filter === "read") return n.read;
    return true;
  });

  const unreadCount = (notifications ?? []).filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description="Important announcements, score submissions, and result publication alerts."
        actions={
          unreadCount > 0 ? (
            <Button variant="outline" size="sm" onClick={handleMarkAll}>
              <CheckCheck className="mr-1.5 size-4" /> Mark All as Read
            </Button>
          ) : null
        }
      />

      <Card className="gap-0 py-0">
        <div className="border-b p-4 flex items-center justify-between">
          <div className="w-48">
            <SelectField
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All Notifications" },
                { value: "unread", label: `Unread (${unreadCount})` },
                { value: "read", label: "Read" },
              ]}
            />
          </div>
          <span className="text-xs text-muted-foreground">{rows.length} total</span>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No notifications"
            description="You have no notifications in this view."
          />
        ) : (
          <div className="divide-y">
            {rows.map((n) => (
              <div
                key={n.id}
                onClick={() => (!n.read ? handleMarkRead(n.id) : null)}
                className={`p-4 flex items-start gap-4 transition-colors ${
                  !n.read ? "bg-primary/5 hover:bg-primary/10 cursor-pointer" : "hover:bg-muted/20"
                }`}
              >
                <span
                  className={`mt-1 grid size-8 shrink-0 place-items-center rounded-full text-xs ${
                    !n.read
                      ? "bg-primary text-primary-foreground font-bold"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Bell className="size-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-sm ${!n.read ? "font-bold text-foreground" : "font-medium text-foreground/80"}`}
                    >
                      {n.title}
                    </p>
                    <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                      <Clock className="size-3" /> {fmtDateTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{n.body}</p>
                </div>
                {!n.read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkRead(n.id);
                    }}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
