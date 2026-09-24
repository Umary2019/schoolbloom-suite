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

export class SupabaseNotificationRepository implements NotificationRepository {
  async getNotifications(): Promise<AppNotification[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("notifications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data as AppNotification[]) ?? [];
  }

  async markAsRead(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("notifications")
      .update({ read: true })
      .eq("id", id);
    if (error) throw error;
  }

  async createNotification(data: Omit<AppNotification, "id" | "createdAt">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("notifications")
      .insert({
        ...data,
        created_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }
}
