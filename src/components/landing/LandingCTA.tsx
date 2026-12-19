import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingCTAProps {
  onSignIn: () => void;
}

export function LandingCTA({ onSignIn }: LandingCTAProps) {
  return (
    <section className="py-16 lg:py-20 bg-[#07162f] text-white relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(216,165,45,.18),transparent_30%),radial-gradient(circle_at_85%_80%,rgba(46,111,186,.22),transparent_32%)]" />
      <div className="absolute inset-x-0 bottom-0 h-10 bg-[linear-gradient(165deg,transparent_48%,#d8a52d_49%,#d8a52d_51%,transparent_52%)] opacity-80" />

      <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 relative text-center space-y-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-4 py-1.5 text-xs font-semibold text-amber-200">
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
            onClick={onSignIn}
            className="w-full sm:w-auto h-12 px-8 text-base rounded-full bg-amber-300 text-[#17233a] hover:bg-amber-200 font-bold shadow-lg"
          >
            Open the Portal
            <ArrowRight className="ml-2 size-4 text-emerald-900" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={onSignIn}
            className="w-full sm:w-auto h-12 px-8 text-base rounded-full font-semibold border-white/30 bg-white/10 text-white hover:bg-white/20"
          >
            Sign In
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
