import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { AppNotification, ID } from "@/types";
import type { NotificationRepository } from "./types";

export class MockNotificationRepository implements NotificationRepository {
  async getNotifications(): Promise<AppNotification[]> {
    return [...getDb().notifications];
  }

  async markAsRead(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      const n = db.notifications.find((x) => x.id === id);
      if (n) n.read = true;
    });
  }

  async createNotification(data: Omit<AppNotification, "id" | "createdAt">): Promise<ID> {
    await delay();
    const id = uid("notif");
    mutate((db) => {
      db.notifications.unshift({
        ...data,
        id,
        createdAt: nowIso(),
      });
    });
    return id;
  }
}

function normalizeNotificationRow(row: Record<string, unknown>): AppNotification {
  const status = String(row["status"] ?? "SENT");
  const type = String(row["type"] ?? "system").toLowerCase();
  const validCategory = (
    ["result", "attendance", "score", "system"].includes(type) ? type : "system"
  ) as AppNotification["category"];

  return {
    id: String(row["id"] ?? ""),
    title: String(row["title"] ?? "Notification"),
    body: String(row["message"] ?? ""),
    createdAt: String(row["created_at"] ?? new Date().toISOString()),
    read: status.toUpperCase() === "READ",
    audience: [],
    category: validCategory,
  };
}

export class SupabaseNotificationRepository implements NotificationRepository {
  async getNotifications(): Promise<AppNotification[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("notifications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.warn("SupabaseNotificationRepository.getNotifications warning:", error.message);
      return [];
    }
    return ((data as Record<string, unknown>[]) ?? []).map(normalizeNotificationRow);
  }

  async markAsRead(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("notifications")
      .update({ status: "READ" })
      .eq("id", id);
    if (error) {
      console.warn("SupabaseNotificationRepository.markAsRead warning:", error.message);
    }
  }

  async createNotification(data: Omit<AppNotification, "id" | "createdAt">): Promise<ID> {
    const { authService } = await import("@/services/authService");
    const school = authService.getActiveSchool();
    const user = authService.currentUser();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("notifications")
      .insert({
        title: data.title,
        message: data.body,
        school_id: school?.id ?? null,
        recipient_user_id: user?.id ?? null,
        type: data.category ?? "system",
        channel: "IN_APP",
        status: data.read ? "READ" : "SENT",
        created_at: new Date().toISOString(),
      })
      .select("id")
      .maybeSingle();

    if (error) {
      console.warn("SupabaseNotificationRepository.createNotification warning:", error.message);
      return uid("ntf");
    }
    return (created?.id as string) ?? uid("ntf");
  }
}
