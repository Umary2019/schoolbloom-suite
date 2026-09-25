import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_PASSWORD } from "@/services/authService";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/app/states";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — SchoolBloom Suite" },
      {
        name: "description",
        content:
          "Sign in to the SchoolBloom Suite portal for students, attendance, scores and results.",
      },
      { property: "og:title", content: "Sign in — SchoolBloom Suite" },
      {
        property: "og:description",
        content: "Staff, parent and student access to the SchoolBloom Suite portal.",
      },
    ],
  }),
  component: LoginPage,
});

const DEMO_ACCOUNTS = [
  { email: "admin@school.demo", label: "Admin (GISS)" },
  { email: "principal@school.demo", label: "Principal" },
  { email: "exam@school.demo", label: "Exam Officer" },
  { email: "bursar@school.demo", label: "Accountant" },
  { email: "teacher@school.demo", label: "Teacher (Math)" },
  { email: "teacher.b@school.demo", label: "Teacher (English)" },
  { email: "formmaster@school.demo", label: "Form Master" },
  { email: "librarian@school.demo", label: "Librarian" },
  { email: "parent@school.demo", label: "Parent" },
  { email: "student@school.demo", label: "Student" },
  { email: "schoolb.user@school.demo", label: "School B (Kaduna Academy)" },
];

function LoginPage() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@school.demo");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const supabaseConnected = isSupabaseConfigured();

  useEffect(() => {
    if (ready && user && user.status === "active") {
      navigate({ to: "/dashboard", replace: true });
    }
  }, [ready, user, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name}`);
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  }

  async function quickSignIn(accountEmail: string) {
    setEmail(accountEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
    setPending(true);
    try {
      const u = await login(accountEmail, DEMO_PASSWORD);
      toast.success(`Welcome back, ${u.name}`);
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <span className="font-semibold text-lg">SchoolBloom Suite</span>
          </Link>
        </div>
        <div className="space-y-4">
          <h2 className="text-3xl font-semibold leading-tight">
            One portal for students, attendance, scores and results.
          </h2>
          <p className="max-w-md text-sidebar-foreground/70">
            Record attendance, enter continuous assessment and examination scores, compute positions
            and publish report cards for the 2026/2027 academic session.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-sidebar-foreground/70">
          {supabaseConnected ? (
            <>
              <CheckCircle2 className="size-3.5 text-emerald-400" />
              <span>Connected to Supabase Cloud · Real JWT Authentication & RLS</span>
            </>
          ) : (
            <span>Offline developer preview environment</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link to="/" className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap className="size-5" aria-hidden />
              </span>
              <span className="font-semibold">SchoolBloom Portal</span>
            </Link>
          </div>

          <Card>
            <CardHeader className="space-y-1">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Sign in</CardTitle>
                {supabaseConnected ? (
                  <Badge
                    variant="outline"
                    className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 gap-1 text-[11px]"
                  >
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Supabase Live
                  </Badge>
                ) : null}
              </div>
              <CardDescription>
                Enter your account credentials or pick a test account below.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} className="space-y-4">
                {error ? <ErrorState message={error} /> : null}
                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  disabled={pending}
                >
                  {pending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                  Sign in
                </Button>
                <div className="flex items-center justify-between text-sm">
                  <Link to="/forgot-password" className="text-primary hover:underline">
                    Forgot your password?
                  </Link>
                  <Link to="/" className="text-muted-foreground hover:underline">
                    Back to Home
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">One-Click Test Accounts</p>
              <span className="text-xs font-mono text-muted-foreground">{DEMO_PASSWORD}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any role to authenticate directly with Supabase Auth:
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((a) => (
                <Button
                  key={a.email}
                  type="button"
                  variant={email === a.email ? "default" : "outline"}
                  size="sm"
                  disabled={pending}
                  className="text-xs h-7"
                  onClick={() => quickSignIn(a.email)}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
