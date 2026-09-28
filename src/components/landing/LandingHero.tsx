import { ArrowRight, CheckCircle2, ClipboardCheck, GraduationCap, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import campusImage from "@/assets/schoolbloom-campus.jpg";

interface LandingHeroProps {
  onRequestDemo: () => void;
  onSignIn: () => void;
}

export function LandingHero({ onRequestDemo, onSignIn }: LandingHeroProps) {
  return (
    <section className="relative min-h-[calc(100svh-4rem)] overflow-hidden border-b border-border bg-primary">
      <img
        src={campusImage}
        alt="Students and a teacher walking through a bright secondary school campus"
        width={1600}
        height={1067}
        className="absolute inset-0 size-full object-cover object-[64%_center]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_94%,transparent)_37%,color-mix(in_oklab,var(--primary)_42%,transparent)_68%,transparent_100%)]" />

      <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl text-primary-foreground">
          <div className="mb-8 flex items-center gap-3 text-xs font-semibold uppercase">
            <span className="h-px w-12 bg-accent" />
            Built for the rhythm of real schools
          </div>
          <h1 className="font-display text-4xl font-bold leading-[1.12] sm:text-5xl lg:text-6xl">
            School management, beautifully organised.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-primary-foreground/80 sm:text-lg">
            Bring attendance, assessments, results and family communication into one calm,
            dependable workspace for your entire school community.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={onRequestDemo} className="h-12 bg-accent px-7 text-accent-foreground hover:bg-accent/90">
              Request a guided demo <ArrowRight className="ml-2 size-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={onSignIn} className="h-12 border-primary-foreground/40 bg-primary-foreground/5 px-7 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              Explore the live portal
            </Button>
          </div>
          <div className="mt-12 grid max-w-xl grid-cols-1 gap-4 border-t border-primary-foreground/20 pt-6 sm:grid-cols-3">
            {[
              [Users, "Every school role", "One connected system"],
              [ClipboardCheck, "100-mark grading", "Checked automatically"],
              [CheckCircle2, "2026/2027", "Demo session ready"],
            ].map(([Icon, title, detail]) => {
              const FeatureIcon = Icon as typeof GraduationCap;
              return (
                <div key={String(title)} className="flex items-start gap-3">
                  <FeatureIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                  <div><p className="text-sm font-semibold">{String(title)}</p><p className="text-xs text-primary-foreground/60">{String(detail)}</p></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 right-0 hidden w-[38%] border-l border-t border-primary-foreground/20 bg-primary/90 px-7 py-5 text-primary-foreground backdrop-blur-sm lg:block">
        <div className="flex items-center justify-between">
          <div><p className="text-xs uppercase text-primary-foreground/60">Live school snapshot</p><p className="font-display text-lg font-bold">Gombe International Secondary School</p></div>
          <span className="grid size-11 place-items-center bg-accent text-accent-foreground"><GraduationCap className="size-5" /></span>
        </div>
      </div>
    </section>
  );
}