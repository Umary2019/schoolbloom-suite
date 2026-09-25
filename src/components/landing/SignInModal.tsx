import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CheckCircle2, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_PASSWORD } from "@/services/authService";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

interface SignInModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DEMO_ACCOUNTS = [
  { email: "admin@school.demo", label: "Admin (GISS)", role: "Administrator" },
  { email: "principal@school.demo", label: "Principal", role: "School Head" },
  { email: "exam@school.demo", label: "Exam Officer", role: "Examinations" },
  { email: "teacher@school.demo", label: "Teacher (Math)", role: "Teaching Staff" },
  { email: "formmaster@school.demo", label: "Form Master", role: "Class Manager" },
  { email: "bursar@school.demo", label: "Accountant", role: "Finance" },
  { email: "parent@school.demo", label: "Parent", role: "Guardian Portal" },
  { email: "student@school.demo", label: "Student", role: "Student Portal" },
  { email: "schoolb.user@school.demo", label: "School B Admin", role: "Tenant 2" },
];

export function SignInModal({ open, onOpenChange }: SignInModalProps) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@school.demo");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const supabaseConnected = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name}`);
      onOpenChange(false);
      navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  }

  async function handleQuickSignIn(accountEmail: string) {
    setEmail(accountEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
    setPending(true);
    try {
      const u = await login(accountEmail, DEMO_PASSWORD);
      toast.success(`Signed in as ${u.name} (${u.role})`);
      onOpenChange(false);
      navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-emerald-600 text-white">
                <GraduationCap className="size-5" />
              </span>
              <span className="font-bold text-base">SchoolBloom Suite</span>
            </div>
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
          <DialogTitle className="text-xl font-bold">Sign In to School Portal</DialogTitle>
          <DialogDescription>
            Enter your credentials or choose a pre-configured role below.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-2">
          {error && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 p-2.5 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="modal-email" className="text-xs">
              Email Address
            </Label>
            <Input
              id="modal-email"
              type="email"
              placeholder="user@school.demo"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="modal-password" className="text-xs">
              Password
            </Label>
            <Input
              id="modal-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 font-semibold"
            disabled={pending}
          >
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Sign In
          </Button>
        </form>

        <div className="mt-4 rounded-lg border bg-muted/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">One-Click Role Switcher</span>
            <span className="font-mono text-muted-foreground">{DEMO_PASSWORD}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Instantly authenticate into live Supabase RLS sessions with any test persona:
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {DEMO_ACCOUNTS.map((a) => (
              <Button
                key={a.email}
                type="button"
                variant={email === a.email ? "default" : "outline"}
                size="sm"
                disabled={pending}
                className="text-xs h-7 px-2.5 font-normal"
                onClick={() => handleQuickSignIn(a.email)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
