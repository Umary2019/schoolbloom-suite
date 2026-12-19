/**
 * Local application repository. This is the single point that knows where the
 * live school data is stored; the rest of the app remains backend-agnostic.
 */
import type { Database } from "@/types";
import { buildSeed } from "@/mock/seed";

const STORAGE_KEY = "giss-sms-db-v2";

let cache: Database | null = null;
let version = 0;
const listeners = new Set<() => void>();

function load(): Database {
  const seed = buildSeed();
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<Database>;
        if (
          parsed &&
          typeof parsed === "object" &&
          parsed.school &&
          Array.isArray(parsed.students)
        ) {
          return { ...seed, ...parsed } as Database;
        }
      }
    } catch (err) {
      console.warn("Failed to restore local application state:", err);
    }
  }
  persistWithoutRefresh(seed);
  return seed;
}

function persistWithoutRefresh(db: Database) {
  cache = db;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.warn("Failed to persist local application state:", err);
    }
  }
}

export function getDb(): Database {
  if (!cache) cache = load();
  return cache;
}

function persist(db: Database) {
  cache = db;
  persistWithoutRefresh(db);
  version += 1;
  listeners.forEach((l) => l());
}

/** Applies an immutable update to the local application database. */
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

export const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export const nowIso = () => new Date().toISOString();

/** Minimal simulated latency to provide realistic loading states in the UI. */
export const delay = (ms = 220) => new Promise<void>((r) => setTimeout(r, ms));

export function getVersion() {
  return version;
}
