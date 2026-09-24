import { getDb, mutate, nowIso, uid } from "@/lib/db";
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
    mutate((db) => {
      db.auditLogs.unshift({
        id: uid("aud"),
        date: nowIso(),
        status: "success",
        ...input,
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
