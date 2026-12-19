import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

function LoginPage() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <div className="hidden flex-col justify-between bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.22),_transparent_40%),linear-gradient(180deg,#0f172a_0%,#111827_100%)] p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <span className="font-semibold text-lg">SchoolBloom Suite</span>
          </Link>
        </div>

        <div className="space-y-5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-200">
            <CheckCircle2 className="size-3.5" />
            Verified school operations platform
          </div>

          <h2 className="max-w-md text-3xl font-semibold leading-tight text-white">
            One secure portal for academic administration, reporting, and parent visibility.
          </h2>

          <p className="max-w-md text-sm leading-7 text-slate-300">
            Record attendance, monitor continuous assessment and examination performance, publish
            results, and give parents and students timely visibility into the academic journey.
          </p>

          <div className="grid max-w-md gap-3 text-sm text-slate-200">
            {[
              "Attendance and class management",
              "Results, report cards, and academic analytics",
              "Finance, admissions, and school communication",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
              >
                <span className="grid size-6 place-items-center rounded-full bg-emerald-500/20 text-emerald-300">
                  <CheckCircle2 className="size-3.5" />
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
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

      <div className="flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link to="/" className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap className="size-5" aria-hidden />
              </span>
              <span className="font-semibold">SchoolBloom Portal</span>
            </Link>
          </div>

          <Card className="border-border/80 bg-card/90 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm">
            <CardHeader className="space-y-2 pb-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20">
                  <GraduationCap className="size-5" aria-hidden />
                </span>
                <div>
                  <CardTitle className="text-xl">Welcome back</CardTitle>
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    School portal access
                  </p>
                </div>
              </div>
              <CardDescription>
                Sign in with your institutional email and password to access your dashboard.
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
        </div>
      </div>
    </div>
  );
}
