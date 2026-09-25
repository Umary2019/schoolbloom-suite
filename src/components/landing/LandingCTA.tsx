import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingCTAProps {
  onRequestDemo: () => void;
  onSignIn: () => void;
}

export function LandingCTA({ onRequestDemo, onSignIn }: LandingCTAProps) {
  return (
    <section className="py-20 lg:py-24 bg-gradient-to-br from-emerald-900 via-teal-900 to-emerald-950 text-white relative overflow-hidden">
      {/* Decorative background glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-emerald-500/20 blur-3xl rounded-full pointer-events-none"
        aria-hidden="true"
      />

      <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 relative text-center space-y-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold text-emerald-200">
          <Sparkles className="size-3.5" />
          <span>Transforming Academic Administration Across Africa</span>
        </div>

        <h2 className="text-3xl font-extrabold sm:text-4xl lg:text-5xl text-white text-balance tracking-tight">
          Ready to Modernize Your School Operations?
        </h2>

        <p className="text-emerald-100/80 text-base sm:text-lg max-w-2xl mx-auto text-balance leading-relaxed">
          Say goodbye to lost paper registers, manual score sheets, and delayed report cards.
          Experience the power of real-time attendance, continuous assessment, and enterprise RLS.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button
            size="lg"
            onClick={onRequestDemo}
            className="w-full sm:w-auto h-12 px-8 text-base bg-white text-emerald-900 hover:bg-emerald-50 font-bold shadow-lg transition-transform hover:scale-[1.02]"
          >
            Request a Guided Demo
            <ArrowRight className="ml-2 size-4 text-emerald-900" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={onSignIn}
            className="w-full sm:w-auto h-12 px-8 text-base font-semibold border-emerald-400/40 text-white hover:bg-emerald-800/50"
          >
            Sign In / Test Drive
          </Button>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-emerald-200/70">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-emerald-400" />
            <span>Fast 24-Hour Deployment</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-emerald-400" />
            <span>Full Data Migration Support</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-emerald-400" />
            <span>Dedicated Training for Teachers</span>
          </div>
        </div>
      </div>
    </section>
  );
}
