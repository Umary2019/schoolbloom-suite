/**
 * Hybrid Authentication Service:
 * - Supports one-click demo users for quick development & review
 * - Integrates with Supabase Auth for production authentication
 */
import { delay, getDb } from "@/lib/db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import type { Role, User } from "@/types";

const SESSION_KEY = "giss-sms-session-v1";
export const DEMO_PASSWORD = "Password123!";

export interface AuthProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
  schoolId?: string;
  phone?: string;
  status: "active" | "suspended";
}

export const authService = {
  demoUsers(): User[] {
    return getDb().users;
  },

  async login(email: string, password: string): Promise<User> {
    const trimmedEmail = email.trim().toLowerCase();
    const demoUser = getDb().users.find((u) => u.email.toLowerCase() === trimmedEmail);

    // 1. Prioritize demo credentials if matched
    if (demoUser && password === DEMO_PASSWORD) {
      if (demoUser.status !== "active") throw new Error("This account has been suspended.");
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ userId: demoUser.id, authType: "demo" }),
        );
      }
      return demoUser;
    }

    // 2. Connect to Supabase Auth if configured
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          if (demoUser) throw new Error("Incorrect password.");
          throw error;
        }

        if (data.user) {
          const metadata = data.user.user_metadata as Record<string, unknown> | undefined;
          const role = (metadata?.["role"] as Role) || "administrator";
          const name = (metadata?.["name"] as string) || data.user.email?.split("@")[0] || "User";

          const suUser: User = {
            id: data.user.id,
            email: data.user.email ?? trimmedEmail,
            name,
            role,
            status: "active",
          };

          if (typeof window !== "undefined") {
            window.localStorage.setItem(
              SESSION_KEY,
              JSON.stringify({ userId: suUser.id, authType: "supabase" }),
            );
          }
          return suUser;
        }
      } catch (err) {
        if (demoUser) {
          const message =
            err instanceof Error && err.message === "Invalid login credentials"
              ? "Incorrect password."
              : err instanceof Error
                ? err.message
                : "Authentication error";
          throw new Error(message);
        }
        throw err;
      }
    }

    if (!demoUser) throw new Error("No account found for that email address.");
    throw new Error("Incorrect password.");
  },

  async logout(): Promise<void> {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(SESSION_KEY);
    }
    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore signout errors
      }
    }
  },

  currentUser(): User | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const { userId } = JSON.parse(raw) as { userId: string };
      return getDb().users.find((u) => u.id === userId) ?? null;
    } catch {
      return null;
    }
  },

  async requestPasswordReset(email: string): Promise<string> {
    const trimmed = email.trim();
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
        if (!error) {
          return `A password reset link has been dispatched to ${trimmed}.`;
        }
      } catch {
        // Fallback
      }
    }
    await delay(500);
    const exists = getDb().users.some((u) => u.email.toLowerCase() === trimmed.toLowerCase());
    if (!exists) throw new Error("No demo account exists for that email address.");
    return `A password reset link would be sent to ${trimmed} once the backend is connected.`;
  },
};
