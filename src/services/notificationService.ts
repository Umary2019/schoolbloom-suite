import { getDb, mutate, nowIso } from "@/lib/db";
import { notificationRepository } from "@/repositories";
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
    if (read) {
      await notificationRepository.markAsRead(id);
    }
    mutate((db) => {
      const n = db.notifications.find((x) => x.id === id);
      if (n) n.read = read;
    });
  },
  async markAllRead(role?: Role) {
    const list = this.list(role);
    await Promise.all(list.map((n) => notificationRepository.markAsRead(n.id)));
    mutate((db) => {
      db.notifications.forEach((n) => {
        if (!role || n.audience.includes(role)) n.read = true;
      });
    });
  },
  async push(data: Omit<AppNotification, "id" | "createdAt" | "read">) {
    const id = await notificationRepository.createNotification({ ...data, read: false });
    mutate((db) => {
      db.notifications.unshift({ ...data, id, createdAt: nowIso(), read: false });
    });
    return id;
  },
};
