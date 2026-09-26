import { getDb, mutate, nowIso, uid } from "@/lib/db";
import { auditLogRepository } from "@/repositories";
import type { AuditLog } from "@/types";

export interface AuditInput {
  userId: string;
  userName: string;
  action: string;
  entity: string;
  description: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
}

export const auditService = {
  list(): AuditLog[] {
    return [...getDb().auditLogs].sort((a, b) => b.date.localeCompare(a.date));
  },
  record(input: AuditInput) {
    const entry: Omit<AuditLog, "id" | "date"> = {
      userId: input.userId,
      userName: input.userName,
      action: input.action,
      entity: input.entity,
      description: input.description,
      status: "success",
      reason: input.reason,
      before: input.before,
      after: input.after,
    };
    auditLogRepository.record(entry).catch((err) => {
      console.warn("Failed to record audit log to Supabase:", err);
    });
    mutate((db) => {
      db.auditLogs.unshift({
        id: uid("aud"),
        date: nowIso(),
        ...entry,
      });
    });
  },
  log(action: string, entity: string, description: string, reason?: string) {
    this.record({
      userId: "usr-admin-1",
      userName: "System Administrator",
      action,
      entity,
      description,
      reason,
    });
  },
};
