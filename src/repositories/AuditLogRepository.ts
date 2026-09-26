import { getDb, mutate, nowIso, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { AuditLog } from "@/types";
import type { AuditLogRepository } from "./types";

export class MockAuditLogRepository implements AuditLogRepository {
  async getLogs(): Promise<AuditLog[]> {
    return [...getDb().auditLogs].sort((a, b) => b.date.localeCompare(a.date));
  }

  async record(log: Omit<AuditLog, "id" | "date">): Promise<void> {
    mutate((db) => {
      db.auditLogs.unshift({
        id: uid("aud"),
        date: nowIso(),
        ...log,
      });
    });
  }
}

function normalizeAuditLogRow(row: Record<string, unknown>): AuditLog {
  const profile = (row["profiles"] as Record<string, unknown> | null) ?? null;
  const userName = (profile?.["full_name"] as string | undefined) ?? "System";
  const action = String(row["action"] ?? "");
  const entityType = String(row["entity_type"] ?? "");
  const reason = (row["reason"] as string | null) ?? undefined;

  return {
    id: String(row["id"] ?? ""),
    date: String(row["created_at"] ?? new Date().toISOString()),
    userId: String(row["user_id"] ?? "system"),
    userName,
    action,
    entity: entityType,
    description: reason ? `${action} on ${entityType}: ${reason}` : `${action} on ${entityType}`,
    status: "success",
    reason,
    before: row["old_data"] ?? undefined,
    after: row["new_data"] ?? undefined,
  };
}

export class SupabaseAuditLogRepository implements AuditLogRepository {
  async getLogs(): Promise<AuditLog[]> {
    const { authService } = await import("@/services/authService");
    const school = authService.getActiveSchool();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query = (supabase.from as any)("audit_logs")
      .select("*, profiles:user_id(full_name)")
      .order("created_at", { ascending: false })
      .limit(50);

    if (school?.id) {
      query = query.eq("school_id", school.id);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("SupabaseAuditLogRepository.getLogs warning:", error.message);
      return [];
    }
    return ((data as Record<string, unknown>[]) ?? []).map(normalizeAuditLogRow);
  }

  async record(log: Omit<AuditLog, "id" | "date">): Promise<void> {
    const { authService } = await import("@/services/authService");
    const school = authService.getActiveSchool();
    const user = authService.currentUser();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("audit_logs").insert({
      school_id: school?.id ?? null,
      user_id: user?.id || (log.userId !== "unknown" ? log.userId : null),
      action: log.action,
      entity_type: log.entity,
      reason: log.reason ?? log.description,
      old_data: (log.before as Record<string, unknown> | null) ?? null,
      new_data: (log.after as Record<string, unknown> | null) ?? null,
      created_at: new Date().toISOString(),
    });
    if (error) {
      console.warn("SupabaseAuditLogRepository.record warning:", error.message);
    }
  }
}
