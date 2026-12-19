/**
 * Authentication Service:
 * - Direct real-time Supabase Auth with RLS-backed profile & membership resolution
 * - Multi-tenant school context and role resolution
 */
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { delay, getDb } from "@/lib/db";
import { getSupabaseAdminClient, isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import { isDatabaseRole, type DatabaseRole, type Role, type User } from "@/types";

export const SESSION_KEY = "giss-sms-session-v1";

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
  authType: "supabase";
  user?: User;
  school?: ActiveSchoolContext;
  membership?: ActiveMembershipContext;
}

export function mapDbRoleToFrontendRole(dbRole: string | null | undefined): Role {
  if (!isDatabaseRole(dbRole)) {
    throw new Error("This account has an invalid or unsupported database role.");
  }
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
      throw new Error("This account has an invalid or unsupported database role.");
  }
}

// In-memory cache
let cachedUser: User | null = null;
let cachedSchool: ActiveSchoolContext | null = null;
let cachedMembership: ActiveMembershipContext | null = null;
let currentAuthMode = "supabase" as const;
const signupCooldownMap = new Map<string, number>();

type CreateUserAccountInput = {
  name: string;
  email: string;
  password: string;
  role: Role;
  phone?: string;
  serviceNumber?: string;
  schoolId?: string;
};

const serverAccessMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return next({
      sendContext: {
        accessToken: session?.access_token ?? null,
      },
    });
  })
  .server(async ({ next, context }) => {
    return next({
      context: {
        accessToken: (context as { accessToken?: string | null }).accessToken ?? null,
      },
    });
  });

function roleForProvisioning(role: Role): DatabaseRole {
  switch (role) {
    case "administrator":
      return "SCHOOL_ADMIN";
    case "principal":
      return "PRINCIPAL";
    case "exam_officer":
      return "EXAM_OFFICER";
    case "teacher":
      return "TEACHER";
    case "form_master":
      return "FORM_MASTER";
    case "parent":
      return "PARENT";
    case "student":
      return "STUDENT";
    case "accountant":
      return "ACCOUNTANT";
    case "librarian":
      return "LIBRARIAN";
  }
}

export const createUserAccountServer = createServerFn({ method: "POST" })
  .middleware([serverAccessMiddleware])
  .validator((input: CreateUserAccountInput) => input)
  .handler(async ({ data, context }) => {
    const name = data.name.trim();
    const email = data.email.trim().toLowerCase();
    const password = data.password.trim();
    const serviceNumber = data.serviceNumber?.trim();

    if (!name) throw new Error("User name is required.");
    if (!email) throw new Error("Email address is required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address.");
    }
    if (!password) throw new Error("Password is required.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters long.");

    const adminClient = getSupabaseAdminClient();
    if (!adminClient) {
      throw new Error(
        "Admin user creation requires a server-side Supabase service-role key. Configure SUPABASE_SERVICE_ROLE_KEY in the backend environment before creating users.",
      );
    }

    const accessToken = (context as { accessToken?: string | null }).accessToken;
    if (!accessToken) {
      throw new Error("Authentication required.");
    }

    const { data: caller, error: callerError } = await adminClient.auth.getUser(accessToken);
    if (callerError || !caller.user) {
      throw new Error("Your session is invalid or has expired. Sign in again.");
    }

    const { data: membership, error: membershipError } = await adminClient
      .from("school_memberships")
      .select("school_id, role, status")
      .eq("user_id", caller.user.id)
      .eq("status", "ACTIVE")
      .limit(1)
      .maybeSingle();

    if (membershipError) {
      throw new Error("Unable to verify your school membership.");
    }
    if (!membership || !isDatabaseRole(membership.role)) {
      throw new Error("You do not have permission to create school users.");
    }

    const callerRole = membership.role;
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL"].includes(callerRole)) {
      throw new Error("You do not have permission to create school users.");
    }

    const targetRole = roleForProvisioning(data.role);
    if (
      targetRole === "SUPER_ADMIN" ||
      ((targetRole === "SCHOOL_ADMIN" || targetRole === "PRINCIPAL") &&
        callerRole !== "SUPER_ADMIN")
    ) {
      throw new Error("You are not authorized to assign this role.");
    }

    const { data: created, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        role: targetRole,
        phone: data.phone?.trim() || "",
        service_number: serviceNumber || "",
        school_id: membership.school_id,
      },
    });

    if (error) {
      const message = String(error.message || "").toLowerCase();
      if (
        error.status === 429 ||
        message.includes("rate limit") ||
        message.includes("email rate limit")
      ) {
        throw new Error(
          "Supabase is temporarily rate-limiting new signups. Please wait a few minutes and try again.",
        );
      }
      if (message.includes("already registered") || message.includes("already exists")) {
        throw new Error(
          "A user account with this email already exists. Please use a different email.",
        );
      }
      throw new Error(error.message || "Unable to create user account.");
    }

    if (!created.user) {
      throw new Error("The account was not created successfully.");
    }

    const { data: provisionedMembership, error: provisionedMembershipError } = await adminClient
      .from("school_memberships")
      .select("id")
      .eq("user_id", created.user.id)
      .eq("school_id", membership.school_id)
      .eq("status", "ACTIVE")
      .maybeSingle();

    if (provisionedMembershipError || !provisionedMembership) {
      await adminClient.auth.admin.deleteUser(created.user.id).catch(() => undefined);
      throw new Error(
        "The account was created but its school membership could not be verified. The account was removed.",
      );
    }

    return {
      id: created.user.id,
      name,
      email,
      role: data.role,
      phone: data.phone?.trim() || undefined,
      status: "active" as const,
      serviceNumber: serviceNumber || undefined,
    } satisfies User;
  });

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
  authType: "supabase",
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
          void triggerSyncCoreData(school.id);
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
  async createUserAccount(payload: {
    name: string;
    email: string;
    password: string;
    role: Role;
    phone?: string;
    serviceNumber?: string;
  }): Promise<User> {
    const name = payload.name.trim();
    const email = payload.email.trim().toLowerCase();
    const password = payload.password.trim();
    const serviceNumber = payload.serviceNumber?.trim();

    if (!name) throw new Error("User name is required.");
    if (!email) throw new Error("Email address is required.");
    if (!password) throw new Error("Password is required.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters long.");

    if (!isSupabaseConfigured()) {
      throw new Error("Supabase cloud backend is not configured.");
    }

    const now = Date.now();
    const previousAttempt = signupCooldownMap.get(email);
    if (previousAttempt && now - previousAttempt < 60_000) {
      throw new Error(
        "This email is temporarily rate-limited by Supabase. Please wait a minute and try again or use another email.",
      );
    }

    const result = await createUserAccountServer({
      data: {
        name,
        email,
        password,
        role: payload.role,
        phone: payload.phone,
        serviceNumber,
        schoolId: authService.getActiveSchool()?.id ?? undefined,
      },
    });

    signupCooldownMap.set(email, now);

    return result;
  },

  async login(email: string, password: string): Promise<User> {
    const trimmedEmail = email.trim().toLowerCase();

    if (!isSupabaseConfigured()) {
      throw new Error("Supabase cloud backend is not configured.");
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const isNetworkError =
          error.message.includes("Failed to fetch") ||
          error.message.includes("NetworkError") ||
          error.status === 0;

        if (isNetworkError) {
          throw new Error(
            "Unable to reach the school database server. Please check your internet connection.",
          );
        }

        if (error.message === "Invalid login credentials") {
          throw new Error("Invalid email or password.");
        }
        throw error;
      }

      if (data.user) {
        const { user, school, membership } = await fetchUserProfileAndMembership(
          data.user.id,
          data.user.email ?? trimmedEmail,
        );
        cachedUser = user;
        cachedSchool = school;
        cachedMembership = membership;
        currentAuthMode = "supabase";
        saveSessionCache(user, school, membership, "supabase");
        void triggerSyncCoreData(school.id);
        notifyListeners(user, school, membership);
        return user;
      }
      throw new Error("No user returned from authentication.");
    } catch (err) {
      if (err instanceof Error) {
        throw err;
      }
      throw new Error("Authentication failed.");
    }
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

  getUser(): User | null {
    return this.currentUser();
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
            void triggerSyncCoreData(school.id);
            notifyListeners(user, school, membership);
            return user;
          } catch (profileErr) {
            console.warn("Failed to load authenticated profile:", profileErr);
            const cached = getSessionCache();
            if (cached?.user && cached.school && cached.membership) {
              cachedUser = cached.user;
              cachedSchool = cached.school;
              cachedMembership = cached.membership;
              return cached.user;
            }
            await supabase.auth.signOut().catch(() => {});
            clearSessionCache();
            return null;
          }
        }
      } catch (err) {
        console.warn("Supabase session restore check failed:", err);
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

  getAuthMode(): "supabase" {
    return "supabase";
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
