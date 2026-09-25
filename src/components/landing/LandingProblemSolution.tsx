import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Lock,
  MessageSquareOff,
  Sparkles,
  Zap,
} from "lucide-react";

export function LandingProblemSolution() {
  const painPoints = [
    {
      icon: FileSpreadsheet,
      title: "Fragmented Paper Registers & Disconnected Sheets",
      desc: "Attendance notebooks get misplaced, handwriting is illegible, and cross-subject attendance reconciliation takes hours every week.",
    },
    {
      icon: Clock,
      title: "Delayed & Error-Prone Report Card Collation",
      desc: "Compiling continuous assessment scores and exam marks manually leads to calculation errors, rank disputes, and days of delayed publishing.",
    },
    {
      icon: MessageSquareOff,
      title: "Disengaged Parents & Communication Gaps",
      desc: "Parents only find out about unexplained absences or slipping academic performance at the end of the term when it is too late to intervene.",
    },
    {
      icon: AlertTriangle,
      title: "Untracked Billing & Revenue Leakage",
      desc: "Tracking school fees on disparate spreadsheets creates reconciliation mismatches, lost receipts, and administrative overhead.",
    },
  ];

  const solutions = [
    {
      icon: Zap,
      title: "Instant Mobile Attendance & Threshold Alerts",
      desc: "Teachers mark daily or period roll calls in seconds. Automated triggers flag students dropping below 75% attendance or consecutive absences.",
    },
    {
      icon: Sparkles,
      title: "Automated 100-Mark Grading & Instant Rankings",
      desc: "Continuous assessments (CA1, CA2, assignments) calculate automatically into terminal exams with dense and competition rankings generated in real time.",
    },
    {
      icon: CheckCircle2,
      title: "Dedicated Real-Time Parent & Student Portals",
      desc: "Parents access attendance history, verified grades, school announcements, and report cards securely from any smartphone or computer.",
    },
    {
      icon: Lock,
      title: "Enterprise Multi-School Tenancy & RLS Security",
      desc: "Each campus is strictly isolated with PostgreSQL Row Level Security. Role-based privileges protect student and financial data end-to-end.",
    },
  ];

  return (
    <section id="problem-solution" className="py-20 lg:py-28 bg-muted/20 border-y border-border/40">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Why SchoolBloom Suite
          </h2>
          <p className="text-3xl font-extrabold sm:text-4xl text-foreground text-balance">
            Replace Administrative Chaos with Cloud-Native Simplicity
          </p>
          <p className="text-muted-foreground text-base sm:text-lg">
            Traditional school management tools force educators to wrestle with spreadsheets and
            paper. SchoolBloom brings every academic and operational workflow under one intelligent
            roof.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {/* Pain Points Column */}
          <div className="rounded-2xl border border-destructive/20 bg-card p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex items-center gap-3 text-destructive pb-2 border-b border-border/60">
              <span className="grid size-10 place-items-center rounded-xl bg-destructive/10">
                <AlertTriangle className="size-5" />
              </span>
              <div>
                <h3 className="font-bold text-lg text-foreground">The Legacy Approach</h3>
                <p className="text-xs text-muted-foreground">What holds most schools back</p>
              </div>
            </div>

            <div className="space-y-6">
              {painPoints.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.title} className="flex gap-4">
                    <div className="shrink-0 mt-0.5">
                      <span className="grid size-8 place-items-center rounded-lg bg-destructive/10 text-destructive">
                        <Icon className="size-4" />
                      </span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-foreground">{p.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Solution Column */}
          <div className="rounded-2xl border border-emerald-500/30 bg-card p-6 sm:p-8 space-y-6 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400 pb-2 border-b border-border/60">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-500/10">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <h3 className="font-bold text-lg text-foreground">The SchoolBloom Standard</h3>
                <p className="text-xs text-muted-foreground">Modern, automated, verified</p>
              </div>
            </div>

            <div className="space-y-6">
              {solutions.map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.title} className="flex gap-4">
                    <div className="shrink-0 mt-0.5">
                      <span className="grid size-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Icon className="size-4" />
                      </span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-foreground">{s.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{s.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
