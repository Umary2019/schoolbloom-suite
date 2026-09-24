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

export class SupabaseAuditLogRepository implements AuditLogRepository {
  async getLogs(): Promise<AuditLog[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("audit_logs")
      .select("*")
      .order("date", { ascending: false });
    if (error) throw error;
    return (data as AuditLog[]) ?? [];
  }

  async record(log: Omit<AuditLog, "id" | "date">): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("audit_logs").insert({
      ...log,
      date: new Date().toISOString(),
    });
    if (error) throw error;
  }
}
