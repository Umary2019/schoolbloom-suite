import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import type { AppNotification, ID, Role } from "@/types";

export const notificationService = {
  list(role?: Role): AppNotification[] {
    return getDb()
      .notifications.filter((n) => !role || n.audience.includes(role))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  unreadCount(role?: Role) {
    return notificationService.list(role).filter((n) => !n.read).length;
  },
  async markRead(id: ID, read = true) {
    await delay(80);
    mutate((db) => {
      const n = db.notifications.find((x) => x.id === id);
      if (n) n.read = read;
    });
  },
  async markAllRead(role?: Role) {
    await delay(120);
    mutate((db) => {
      db.notifications.forEach((n) => {
        if (!role || n.audience.includes(role)) n.read = true;
      });
    });
  },
  async push(data: Omit<AppNotification, "id" | "createdAt" | "read">) {
    mutate((db) => {
      db.notifications.unshift({ ...data, id: uid("ntf"), createdAt: nowIso(), read: false });
    });
  },
};
