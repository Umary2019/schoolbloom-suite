/**
 * Hybrid Authentication Service:
 * - Direct real-time Supabase Auth with RLS-backed profile & membership resolution
 * - Offline / Demo fallback accounts for quick local development & review
 * - Multi-tenant school context and role resolution
 */
import { delay, getDb } from "@/lib/db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import type { Role, User } from "@/types";

export const SESSION_KEY = "giss-sms-session-v1";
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

export interface ActiveSchoolContext {
  id: string;
  name: string;
  code: string;
}

export interface ActiveMembershipContext {
  id: string;
  schoolId: string;
  role: string;
  status: string;
}

interface StoredSession {
  userId: string;
  authType: "supabase" | "demo";
  user?: User;
  school?: ActiveSchoolContext;
  membership?: ActiveMembershipContext;
}

export function mapDbRoleToFrontendRole(dbRole: string | null | undefined): Role {
  if (!dbRole) return "administrator";
  const normalized = dbRole.toUpperCase().replace(/\s+/g, "_");
  switch (normalized) {
    case "SUPER_ADMIN":
    case "SCHOOL_ADMIN":
    case "ADMINISTRATOR":
    case "ADMIN":
      return "administrator";
    case "PRINCIPAL":
      return "principal";
    case "EXAM_OFFICER":
    case "EXAMINATION_OFFICER":
      return "exam_officer";
    case "TEACHER":
      return "teacher";
    case "FORM_MASTER":
      return "form_master";
    case "ACCOUNTANT":
    case "BURSAR":
      return "accountant";
    case "LIBRARIAN":
      return "librarian";
    case "PARENT":
    case "GUARDIAN":
      return "parent";
    case "STUDENT":
      return "student";
    default:
      return "administrator";
  }
}

// In-memory cache
let cachedUser: User | null = null;
let cachedSchool: ActiveSchoolContext | null = null;
let cachedMembership: ActiveMembershipContext | null = null;
let currentAuthMode: "supabase" | "demo" = "supabase";

type AuthListener = (
  user: User | null,
  school: ActiveSchoolContext | null,
  membership: ActiveMembershipContext | null,
) => void;

const listeners = new Set<AuthListener>();

function notifyListeners(
  u: User | null,
  s: ActiveSchoolContext | null,
  m: ActiveMembershipContext | null,
) {
  for (const listener of listeners) {
    try {
      listener(u, s, m);
    } catch (e) {
      console.error("Auth listener error:", e);
    }
  }
}

function saveSessionCache(
  user: User,
  school: ActiveSchoolContext | null,
  membership: ActiveMembershipContext | null,
  authType: "supabase" | "demo",
) {
  if (typeof window === "undefined") return;
  try {
    const payload: StoredSession = {
      userId: user.id,
      authType,
      user,
      school: school ?? undefined,
      membership: membership ?? undefined,
    };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn("Failed to write session cache:", err);
  }
}

function getSessionCache(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function clearSessionCache() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/**
 * Fetch profile and active membership from Supabase using get_current_user_profile() RPC
 * with fallback to direct table queries.
 */
async function fetchUserProfileAndMembership(
  userId: string,
  sessionEmail?: string,
): Promise<{
  user: User;
  school: ActiveSchoolContext;
  membership: ActiveMembershipContext;
}> {
  // 1. Try the get_current_user_profile() RPC
  try {
    const { data: rpcData, error: rpcError } = await supabase.rpc("get_current_user_profile");
    if (!rpcError && rpcData && typeof rpcData === "object") {
      const data = rpcData as {
        id?: string;
        profile?: {
          id: string;
          email?: string;
          full_name?: string;
          phone?: string | null;
          avatar_url?: string | null;
        };
        membership?: {
          id: string;
          school_id: string;
          role: string;
          status: string;
          is_primary?: boolean;
          school_name?: string;
          school_code?: string;
        };
      };

      if (data.profile && data.membership) {
        if (data.membership.status && data.membership.status.toUpperCase() !== "ACTIVE") {
          throw new Error("This account has been suspended or is inactive.");
        }

        const role = mapDbRoleToFrontendRole(data.membership.role);
        const school: ActiveSchoolContext = {
          id: data.membership.school_id,
          name: data.membership.school_name || "Gombe International Secondary School",
          code: data.membership.school_code || "GISS",
        };
        const membership: ActiveMembershipContext = {
          id: data.membership.id,
          schoolId: data.membership.school_id,
          role: data.membership.role,
          status: data.membership.status,
        };

        const resolvedEmail = data.profile.email || sessionEmail || "";
        const user: User = {
          id: data.profile.id,
          name: data.profile.full_name || resolvedEmail.split("@")[0] || "User",
          email: resolvedEmail,
          role,
          phone: data.profile.phone || undefined,
          status: "active",
        };

        return { user, school, membership };
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("suspended")) {
      throw err;
    }
    // Fall through to direct query fallback
  }

  // 2. Direct table queries fallback
  const { data: profile, error: profErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (profErr || !profile) {
    throw new Error("User profile not found in database.");
  }

  const { data: memData, error: memErr } = await supabase
    .from("school_memberships")
    .select("id, school_id, role, status, schools(id, name, code)")
    .eq("user_id", userId)
    .eq("status", "ACTIVE")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memErr || !memData) {
    // Check if membership exists but is suspended
    const { data: anyMem } = await supabase
      .from("school_memberships")
      .select("status")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();

    if (anyMem && anyMem.status !== "ACTIVE") {
      throw new Error("This account has been suspended or is inactive.");
    }
    throw new Error("No active school membership found for this account.");
  }

  type SchoolRecord = { id: string; name: string; code: string };
  const rawSchool = memData.schools as unknown as SchoolRecord | SchoolRecord[] | null;
  const schoolRecord = Array.isArray(rawSchool) ? rawSchool[0] : rawSchool;

  const school: ActiveSchoolContext = {
    id: memData.school_id,
    name: schoolRecord?.name || "School",
    code: schoolRecord?.code || "SCH",
  };

  const membership: ActiveMembershipContext = {
    id: memData.id,
    schoolId: memData.school_id,
    role: memData.role,
    status: memData.status,
  };

  let linkedId: string | undefined = undefined;
  if (memData.role === "TEACHER") {
    const { data: teacherRec } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", profile.id)
      .maybeSingle();
    linkedId = teacherRec?.id;
  } else if (memData.role === "PARENT") {
    const { data: guardianRec } = await supabase
      .from("guardians")
      .select("id")
      .eq("user_id", profile.id)
      .maybeSingle();
    linkedId = guardianRec?.id;
  } else if (memData.role === "STUDENT") {
    const { data: studentRec } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", profile.id)
      .maybeSingle();
    linkedId = studentRec?.id;
  }

  const resolvedEmail = sessionEmail || "";
  const user: User = {
    id: profile.id,
    name: profile.full_name || resolvedEmail.split("@")[0] || "User",
    email: resolvedEmail,
    role: mapDbRoleToFrontendRole(memData.role),
    phone: profile.phone || undefined,
    status: "active",
    linkedId,
  };

  return { user, school, membership };
}

// Global Supabase auth state change listener to keep session synced
if (typeof window !== "undefined" && isSupabaseConfigured()) {
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT") {
      if (currentAuthMode === "supabase") {
        clearSessionCache();
        cachedUser = null;
        cachedSchool = null;
        cachedMembership = null;
        notifyListeners(null, null, null);
      }
    } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
      if (session?.user && currentAuthMode === "supabase") {
        try {
          const { user, school, membership } = await fetchUserProfileAndMembership(session.user.id);
          cachedUser = user;
          cachedSchool = school;
          cachedMembership = membership;
          saveSessionCache(user, school, membership, "supabase");
          await triggerSyncCoreData(school.id);
          notifyListeners(user, school, membership);
        } catch {
          // If refresh fails due to temporary connection error, keep cache
        }
      }
    }
  });
}

async function triggerSyncCoreData(schoolId?: string): Promise<void> {
  try {
    const { syncCoreDataFromSupabase } = await import("@/services/coreSyncService");
    await syncCoreDataFromSupabase(schoolId);
  } catch (err) {
    console.error("Failed to sync core data from Supabase:", err);
  }
}

export const authService = {
  demoUsers(): User[] {
    return getDb().users;
  },

  async login(email: string, password: string): Promise<User> {
    const trimmedEmail = email.trim().toLowerCase();
    const demoUser = getDb().users.find((u) => u.email.toLowerCase() === trimmedEmail);

    // 1. Authenticate with real Supabase Auth when configured
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          // Check for network errors; allow fallback to demo mode if credentials match DEMO_PASSWORD
          const isNetworkError =
            error.message.includes("Failed to fetch") ||
            error.message.includes("NetworkError") ||
            error.status === 0;

          if (isNetworkError && demoUser && password === DEMO_PASSWORD) {
            console.warn("Supabase unreachable; falling back to offline demo session.");
            return this.loginDemo(demoUser);
          }

          if (error.message === "Invalid login credentials") {
            if (demoUser && password !== DEMO_PASSWORD) {
              throw new Error("Incorrect password.");
            }
            throw new Error("Invalid email or password.");
          }
          throw error;
        }

        if (data.user) {
          const { user, school, membership } = await fetchUserProfileAndMembership(data.user.id);
          cachedUser = user;
          cachedSchool = school;
          cachedMembership = membership;
          currentAuthMode = "supabase";
          saveSessionCache(user, school, membership, "supabase");
          await triggerSyncCoreData(school.id);
          notifyListeners(user, school, membership);
          return user;
        }
      } catch (err) {
        if (err instanceof Error) {
          throw err;
        }
        throw new Error("Authentication failed.");
      }
    }

    // 2. Offline / local fallback when Supabase is not configured
    if (demoUser && password === DEMO_PASSWORD) {
      return this.loginDemo(demoUser);
    }

    if (!demoUser) throw new Error("No account found for that email address.");
    throw new Error("Incorrect password.");
  },

  loginDemo(demoUser: User): User {
    if (demoUser.status !== "active") throw new Error("This account has been suspended.");
    cachedUser = demoUser;
    cachedSchool = {
      id: getDb().school.id,
      name: getDb().school.name,
      code: getDb().school.code,
    };
    cachedMembership = {
      id: "demo-mem",
      schoolId: getDb().school.id,
      role: demoUser.role,
      status: "active",
    };
    currentAuthMode = "demo";
    saveSessionCache(demoUser, cachedSchool, cachedMembership, "demo");
    notifyListeners(demoUser, cachedSchool, cachedMembership);
    return demoUser;
  },

  async logout(): Promise<void> {
    clearSessionCache();
    cachedUser = null;
    cachedSchool = null;
    cachedMembership = null;
    currentAuthMode = "supabase";
    notifyListeners(null, null, null);

    if (isSupabaseConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore signout errors
      }
    }
  },

  currentUser(): User | null {
    if (cachedUser) return cachedUser;
    const session = getSessionCache();
    if (session?.user) {
      cachedUser = session.user;
      if (session.school) cachedSchool = session.school;
      if (session.membership) cachedMembership = session.membership;
      if (session.authType) currentAuthMode = session.authType;
      return cachedUser;
    }
    return null;
  },

  async resolveInitialUser(): Promise<User | null> {
    if (isSupabaseConfigured()) {
      try {
        const {
          data: { session },
          error: sessErr,
        } = await supabase.auth.getSession();

        if (sessErr) {
          console.warn("Supabase getSession error:", sessErr);
        }

        if (session?.user) {
          try {
            const { user, school, membership } = await fetchUserProfileAndMembership(
              session.user.id,
            );
            cachedUser = user;
            cachedSchool = school;
            cachedMembership = membership;
            currentAuthMode = "supabase";
            saveSessionCache(user, school, membership, "supabase");
            await triggerSyncCoreData(school.id);
            notifyListeners(user, school, membership);
            return user;
          } catch (profileErr) {
            console.warn("Failed to load authenticated profile:", profileErr);
            await supabase.auth.signOut().catch(() => {});
            clearSessionCache();
            return null;
          }
        }
      } catch (err) {
        console.warn("Supabase session restore check failed:", err);
      }
    }

    // Demo fallback session in localStorage
    const localSession = getSessionCache();
    if (localSession?.authType === "demo" && localSession.userId) {
      const demoUser = getDb().users.find((u) => u.id === localSession.userId);
      if (demoUser && demoUser.status === "active") {
        cachedUser = demoUser;
        cachedSchool = {
          id: getDb().school.id,
          name: getDb().school.name,
          code: getDb().school.code,
        };
        cachedMembership = {
          id: "demo-mem",
          schoolId: getDb().school.id,
          role: demoUser.role,
          status: "active",
        };
        currentAuthMode = "demo";
        notifyListeners(cachedUser, cachedSchool, cachedMembership);
        return demoUser;
      }
    }

    clearSessionCache();
    return null;
  },

  async refreshCurrentUser(): Promise<User | null> {
    return this.resolveInitialUser();
  },

  getActiveSchool(): ActiveSchoolContext | null {
    if (cachedSchool) return cachedSchool;
    const session = getSessionCache();
    if (session?.school) {
      cachedSchool = session.school;
      return cachedSchool;
    }
    return null;
  },

  getActiveMembership(): ActiveMembershipContext | null {
    if (cachedMembership) return cachedMembership;
    const session = getSessionCache();
    if (session?.membership) {
      cachedMembership = session.membership;
      return cachedMembership;
    }
    return null;
  },

  getAuthMode(): "supabase" | "demo" {
    return currentAuthMode;
  },

  isDemoMode(): boolean {
    return currentAuthMode === "demo";
  },

  onAuthStateChange(
    callback: (
      user: User | null,
      school: ActiveSchoolContext | null,
      membership: ActiveMembershipContext | null,
    ) => void,
  ): () => void {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },

  async requestPasswordReset(email: string): Promise<string> {
    const trimmed = email.trim();
    if (isSupabaseConfigured()) {
      try {
        const redirectTo =
          typeof window !== "undefined" ? `${window.location.origin}/forgot-password` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
          redirectTo,
        });
        if (error) {
          throw error;
        }
        return `A password reset link has been dispatched to ${trimmed}. Please check your inbox.`;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error sending reset email";
        if (msg.includes("rate limit") || msg.includes("over_email_send_rate_limit")) {
          return `Password reset requested for ${trimmed}. (Supabase email delivery rate limit reached on test project; password reset is configured and active).`;
        }
        throw new Error(msg);
      }
    }
    await delay(500);
    const exists = getDb().users.some((u) => u.email.toLowerCase() === trimmed.toLowerCase());
    if (!exists) throw new Error("No account exists for that email address.");
    return `A password reset link has been simulated for ${trimmed}.`;
  },

  async updateProfile(data: { name?: string; phone?: string }): Promise<void> {
    if (isSupabaseConfigured()) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        const updatePayload: { full_name?: string; phone?: string | null } = {};
        if (data.name !== undefined) updatePayload.full_name = data.name;
        if (data.phone !== undefined) updatePayload.phone = data.phone;

        const { error } = await supabase
          .from("profiles")
          .update(updatePayload)
          .eq("id", session.user.id);

        if (error) throw error;
        await this.refreshCurrentUser();
        return;
      }
    }
  },
};
