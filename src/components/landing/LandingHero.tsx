import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LandingHeroProps {
  onRequestDemo: () => void;
  onSignIn: () => void;
}

export function LandingHero({ onRequestDemo, onSignIn }: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28 lg:pt-24 lg:pb-32 bg-gradient-to-b from-background via-emerald-500/[0.03] to-background">
      {/* Decorative gradient blur backdrop */}
      <div
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-emerald-500/15 via-teal-400/10 to-transparent blur-3xl pointer-events-none rounded-full"
        aria-hidden="true"
      />

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
        <div className="mx-auto max-w-3xl text-center space-y-6">
          {/* Trust Pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300 backdrop-blur-sm">
            <Sparkles className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Modern Education ERP Built for Academic Excellence</span>
            <span className="text-emerald-500/40">|</span>
            <span className="font-semibold">Session 2026/2027</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl text-foreground text-balance">
            The Complete Operating System for{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 dark:from-emerald-400 dark:to-teal-300">
              Modern African Schools
            </span>
          </h1>

          {/* Subheadline */}
          <p className="text-base sm:text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto text-balance leading-relaxed">
            Eliminate paper registers, manual computation errors, and delayed report cards.
            SchoolBloom Suite unifies attendance, continuous assessment, terminal grading, and
            parent portals on a secure cloud database.
          </p>

          {/* CTA Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Button
              size="lg"
              onClick={onRequestDemo}
              className="w-full sm:w-auto h-12 px-8 text-base bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-md shadow-emerald-600/25 transition-all hover:scale-[1.02]"
            >
              Request a Guided Demo
              <ArrowRight className="ml-2 size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={onSignIn}
              className="w-full sm:w-auto h-12 px-7 text-base font-medium border-border/80 hover:bg-muted"
            >
              Explore Live Portal
            </Button>
          </div>

          {/* Trust Highlights */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>Multi-School Tenant Isolation</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ClipboardCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>Automated 100-Mark Grading</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>Admins, Teachers, Parents & Students</span>
            </div>
          </div>
        </div>

        {/* Product Visual Mockup */}
        <div className="mt-12 lg:mt-16 relative mx-auto max-w-5xl rounded-2xl border border-border/80 bg-card/60 p-2 sm:p-4 shadow-2xl backdrop-blur-xl">
          {/* Mockup Topbar */}
          <div className="flex items-center justify-between border-b border-border/60 pb-3 px-3">
            <div className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-red-400/80" />
              <span className="size-3 rounded-full bg-amber-400/80" />
              <span className="size-3 rounded-full bg-emerald-400/80" />
              <span className="ml-2 font-mono text-xs text-muted-foreground hidden sm:inline">
                https://portal.schoolbloom.org/giss
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="text-[11px] gap-1 text-emerald-600 dark:text-emerald-400"
              >
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Demo Session
              </Badge>
            </div>
          </div>

          {/* Mockup Dashboard Content */}
          <div className="p-3 sm:p-6 space-y-5 bg-background/50 rounded-xl mt-2">
            {/* School Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-gradient-to-r from-emerald-950/10 via-teal-950/5 to-transparent border border-emerald-500/20">
              <div className="flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-lg bg-emerald-600 text-white font-bold">
                  <GraduationCap className="size-6" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-base sm:text-lg">
                    Gombe International Secondary School
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    2026/2027 Academic Session · First Term · Active Term Roster
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Standard 100-Mark Scheme
                </span>
              </div>
            </div>

            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground text-xs">
                  <span>Enrolled Students</span>
                  <Users className="size-3.5" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-foreground">1,248</p>
                <p className="text-[11px] text-emerald-600 font-medium">Across JSS1 - SS3</p>
              </div>

              <div className="rounded-xl border bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground text-xs">
                  <span>Daily Attendance</span>
                  <ClipboardCheck className="size-3.5" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-emerald-600">98.4%</p>
                <p className="text-[11px] text-muted-foreground">Today's active classes</p>
              </div>

              <div className="rounded-xl border bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground text-xs">
                  <span>CA Scheme Total</span>
                  <Award className="size-3.5" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-foreground">100 / 100</p>
                <p className="text-[11px] text-emerald-600 font-medium">CA1 + CA2 + ASG + Exam</p>
              </div>

              <div className="rounded-xl border bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground text-xs">
                  <span>Published Reports</span>
                  <CheckCircle2 className="size-3.5" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-foreground">94.8%</p>
                <p className="text-[11px] text-muted-foreground">First Term collation</p>
              </div>
            </div>

            {/* Interactive Preview Table */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-semibold">
                <span>Recent Academic & Attendance Activity (JSS 2A)</span>
                <span className="text-muted-foreground font-normal">Real-Time Sync</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-muted/10 text-muted-foreground">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">Student Name</th>
                      <th className="py-2 px-3 text-left font-medium">Admission No.</th>
                      <th className="py-2 px-3 text-left font-medium">Class Section</th>
                      <th className="py-2 px-3 text-left font-medium">Attendance</th>
                      <th className="py-2 px-3 text-right font-medium">CA 1 (10)</th>
                      <th className="py-2 px-3 text-right font-medium">Exam (70)</th>
                      <th className="py-2 px-3 text-right font-medium">Total / Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    <tr className="hover:bg-muted/30">
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">
                        Fatima Usman
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">GISS/2026/1001</td>
                      <td className="py-2.5 px-3 font-sans">JSS 2A</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                          Present
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">9.5</td>
                      <td className="py-2.5 px-3 text-right">64.0</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                        92.5 (A1)
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">
                        Ahmad Bello
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">GISS/2026/1003</td>
                      <td className="py-2.5 px-3 font-sans">JSS 2A</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                          Present
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">8.0</td>
                      <td className="py-2.5 px-3 text-right">58.0</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                        84.0 (B2)
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">
                        Musa Ibrahim
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">GISS/2026/1004</td>
                      <td className="py-2.5 px-3 font-sans">JSS 2A</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-[10px] font-sans font-semibold text-amber-700 dark:text-amber-300">
                          Late
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">7.5</td>
                      <td className="py-2.5 px-3 text-right">51.0</td>
                      <td className="py-2.5 px-3 text-right font-bold text-foreground">
                        75.5 (B3)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
