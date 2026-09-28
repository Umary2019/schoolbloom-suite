import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { LandingNavbar } from "./LandingNavbar";
import { LandingHero } from "./LandingHero";
import { LandingProblemSolution } from "./LandingProblemSolution";
import { LandingCoreFeatures } from "./LandingCoreFeatures";
import { LandingShowcases } from "./LandingShowcases";
import { LandingFAQ } from "./LandingFAQ";
import { LandingCTA } from "./LandingCTA";
import { LandingFooter } from "./LandingFooter";
import { SignInModal } from "./SignInModal";

export function LandingPage() {
  const { user, ready } = useAuth();
  const [signInModalOpen, setSignInModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-emerald-500/20 selection:text-emerald-900 dark:selection:text-emerald-200">
      {/* Active Session Notification Bar */}
      {ready && user && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-medium text-center flex items-center justify-center gap-2">
          <CheckCircle2 className="size-3.5 shrink-0" />
          <span>
            You are currently signed in as <strong className="font-semibold">{user.name}</strong> (
            {user.role}).
          </span>
          <Link
            to="/dashboard"
            className="underline underline-offset-2 hover:text-emerald-100 font-semibold inline-flex items-center gap-0.5 ml-1"
          >
            Open Dashboard <ArrowRight className="size-3" />
          </Link>
        </div>
      )}

      {/* Sticky Header Navigation */}
      <LandingNavbar onSignIn={() => setSignInModalOpen(true)} />

      {/* Main Content Sections */}
      <main className="flex-1">
        <LandingHero onSignIn={() => setSignInModalOpen(true)} />
        <LandingProblemSolution />
        <LandingCoreFeatures />
        <LandingShowcases />
        <LandingFAQ />
        <LandingCTA onSignIn={() => setSignInModalOpen(true)} />
      </main>

      {/* Footer */}
      <LandingFooter />

      {/* Modal */}
      <SignInModal open={signInModalOpen} onOpenChange={setSignInModalOpen} />
    </div>
  );
}
