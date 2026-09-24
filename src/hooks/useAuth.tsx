import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  authService,
  type ActiveMembershipContext,
  type ActiveSchoolContext,
} from "@/services/authService";
import type { Role, User } from "@/types";

export interface AuthValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
  activeSchool: ActiveSchoolContext | null;
  membership: ActiveMembershipContext | null;
  authMode: "supabase" | "demo";
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authService.currentUser());
  const [activeSchool, setActiveSchool] = useState<ActiveSchoolContext | null>(() =>
    authService.getActiveSchool(),
  );
  const [membership, setMembership] = useState<ActiveMembershipContext | null>(() =>
    authService.getActiveMembership(),
  );
  const [authMode, setAuthMode] = useState<"supabase" | "demo">(() => authService.getAuthMode());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      try {
        const initialUser = await authService.resolveInitialUser();
        if (isMounted) {
          setUser(initialUser);
          setActiveSchool(authService.getActiveSchool());
          setMembership(authService.getActiveMembership());
          setAuthMode(authService.getAuthMode());
        }
      } catch (err) {
        console.error("Auth initialization failed:", err);
      } finally {
        if (isMounted) {
          setReady(true);
        }
      }
    }

    init();

    const unsubscribe = authService.onAuthStateChange((newUser, newSchool, newMembership) => {
      if (isMounted) {
        setUser(newUser);
        setActiveSchool(newSchool);
        setMembership(newMembership);
        setAuthMode(authService.getAuthMode());
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const u = await authService.login(email, password);
    setUser(u);
    setActiveSchool(authService.getActiveSchool());
    setMembership(authService.getActiveMembership());
    setAuthMode(authService.getAuthMode());
    return u;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setActiveSchool(null);
    setMembership(null);
    setAuthMode("supabase");
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await authService.refreshCurrentUser();
    setUser(u);
    setActiveSchool(authService.getActiveSchool());
    setMembership(authService.getActiveMembership());
    setAuthMode(authService.getAuthMode());
    return u;
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      login,
      logout,
      hasRole: (...roles: Role[]) =>
        user && user.status === "active" ? roles.includes(user.role) : false,
      activeSchool,
      membership,
      authMode,
      refreshUser,
    }),
    [user, ready, login, logout, activeSchool, membership, authMode, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
