import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_PASSWORD } from "@/services/authService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/app/states";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — GISS School Management System" },
      {
        name: "description",
        content:
          "Sign in to the Gombe International Secondary School management portal for students, attendance, scores and results.",
      },
      { property: "og:title", content: "Sign in — GISS School Management System" },
      {
        property: "og:description",
        content: "Staff, parent and student access to the GISS school management portal.",
      },
    ],
  }),
  component: LoginPage,
});

const DEMO_ACCOUNTS = [
  { email: "admin@school.demo", label: "Administrator" },
  { email: "principal@school.demo", label: "Principal" },
  { email: "exam@school.demo", label: "Examination Officer" },
  { email: "bursar@school.demo", label: "Accountant / Bursar" },
  { email: "teacher@school.demo", label: "Teacher" },
  { email: "formmaster@school.demo", label: "Form Master" },
  { email: "librarian@school.demo", label: "Librarian" },
  { email: "parent@school.demo", label: "Parent" },
  { email: "student@school.demo", label: "Student" },
];

function LoginPage() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@school.demo");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (ready && user) navigate({ to: "/dashboard", replace: true });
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
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <GraduationCap className="size-6" aria-hidden />
          </span>
          <span className="font-semibold">Gombe International Secondary School</span>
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
        <p className="text-xs text-sidebar-foreground/50">
          Demonstration environment — data is stored in this browser only.
        </p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap className="size-5" aria-hidden />
              </span>
              <span className="font-semibold">GISS Portal</span>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Sign in</CardTitle>
              <CardDescription>Use one of the demo accounts below.</CardDescription>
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
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                  Sign in
                </Button>
                <div className="text-center text-sm">
                  <Link to="/forgot-password" className="text-primary hover:underline">
                    Forgot your password?
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-lg border bg-card p-4">
            <p className="text-sm font-medium">Demo accounts</p>
            <p className="text-xs text-muted-foreground">
              Password for every account: <span className="font-mono">{DEMO_PASSWORD}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <Button
                  key={a.email}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(DEMO_PASSWORD);
                  }}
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
