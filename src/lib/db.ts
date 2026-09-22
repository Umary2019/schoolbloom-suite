/**
 * Mock repository. This is the ONLY module that knows where data lives.
 * Replacing it with an HTTP repository later leaves services/hooks/UI untouched.
 */
import type { Database } from "@/types";
import { buildSeed } from "@/mock/seed";

const STORAGE_KEY = "giss-sms-db-v1";

let cache: Database | null = null;
let version = 0;
const listeners = new Set<() => void>();

function load(): Database {
  if (typeof window === "undefined") return buildSeed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Database;
  } catch {
    /* corrupted demo data — fall back to a fresh seed */
  }
  const seed = buildSeed();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    /* storage unavailable (private mode) — stay in memory */
  }
  return seed;
}

export function getDb(): Database {
  if (!cache) cache = load();
  return cache;
}

function persist(db: Database) {
  cache = db;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      /* ignore */
    }
  }
  version += 1;
  listeners.forEach((l) => l());
}

/** Applies an immutable update to the mock database. */
export function mutate(updater: (db: Database) => Database | void): Database {
  const current = getDb();
  const draft: Database = JSON.parse(JSON.stringify(current));
  const next = updater(draft) ?? draft;
  persist(next);
  return next;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetDb() {
  persist(buildSeed());
}

export const uid = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export const nowIso = () => new Date().toISOString();

/** Simulated network latency so loading states are real. */
export const delay = (ms = 220) => new Promise<void>((r) => setTimeout(r, ms));

export function getVersion() {
  return version;
}
