/**
 * DEMO-ONLY authentication. No network calls, no real credentials.
 * A future implementation will exchange these for a real token endpoint and
 * the server will own every authorization decision.
 */
import { delay, getDb } from "@/lib/db";
import type { User } from "@/types";

const SESSION_KEY = "giss-sms-session-v1";
export const DEMO_PASSWORD = "Password123!";

export const authService = {
  demoUsers(): User[] {
    return getDb().users;
  },

  async login(email: string, password: string): Promise<User> {
    await delay(400);
    const user = getDb().users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!user) throw new Error("No demo account exists for that email address.");
    if (password !== DEMO_PASSWORD) throw new Error("Incorrect password.");
    if (user.status !== "active") throw new Error("This account has been suspended.");
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id }));
    }
    return user;
  },

  logout() {
    if (typeof window !== "undefined") window.localStorage.removeItem(SESSION_KEY);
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
    await delay(500);
    const exists = getDb().users.some(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!exists) throw new Error("No demo account exists for that email address.");
    // A real implementation will call the backend, which owns the email delivery.
    return `A password reset link would be sent to ${email} once the backend is connected.`;
  },
};
