import { useState } from "react";
import {
  AlertCircle,
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Shield,
  Smartphone,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

export function LandingShowcases() {
  const [activeTab, setActiveTab] = useState("attendance");

  return (
    <section id="showcase" className="py-20 lg:py-28 bg-muted/30 border-y border-border/40">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <Badge
            variant="outline"
            className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 uppercase tracking-widest text-[11px] font-semibold"
          >
            Interactive Walkthrough
          </Badge>
          <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground text-balance">
            Explore the Core Academic Engines in Action
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg">
            See how SchoolBloom handles mission-critical classroom routines with speed, precision,
            and complete institutional transparency.
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full max-w-5xl mx-auto space-y-8"
        >
          <div className="flex justify-center">
            <TabsList className="grid grid-cols-3 h-12 w-full max-w-xl p-1 bg-background/80 border shadow-sm">
              <TabsTrigger
                value="attendance"
                className="gap-2 text-xs sm:text-sm data-[state=active]:bg-[#07162f] data-[state=active]:text-amber-300"
              >
                <CalendarCheck className="size-4" />
                Attendance
              </TabsTrigger>
              <TabsTrigger
                value="assessment"
                className="gap-2 text-xs sm:text-sm data-[state=active]:bg-[#07162f] data-[state=active]:text-amber-300"
              >
                <Award className="size-4" />
                Assessments & Results
              </TabsTrigger>
              <TabsTrigger
                value="portal"
                className="gap-2 text-xs sm:text-sm data-[state=active]:bg-[#07162f] data-[state=active]:text-amber-300"
              >
                <Smartphone className="size-4" />
                Parent & Student Portal
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: ATTENDANCE SHOWCASE */}
          <TabsContent value="attendance" className="space-y-6">
            <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <UserCheck className="size-3.5" />
                    Zero Friction Roll Calls
                  </div>
                  <h3 className="text-2xl font-bold text-foreground">
                    Real-Time Attendance with Automated Early Warnings
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Mark whole classes in two taps with "Mark All Present". Record period-by-period
                    subject attendance or morning daily registers with instant sync to the cloud.
                  </p>
                  <ul className="space-y-2.5 text-xs text-foreground/90 pt-2">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Supports 6 official statuses: Present, Absent, Late, Excused, Medical,
                        Authorized
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>Automatic chronic absence alerts when attendance drops under 75%</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Role-scoped: Subject teachers only mark assigned subjects; Form Masters
                        oversee their section
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="lg:col-span-7 rounded-xl border bg-muted/30 p-4 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3 text-xs">
                    <div>
                      <p className="font-bold text-foreground">JSS 2A — Daily Morning Register</p>
                      <p className="text-muted-foreground text-[11px]">
                        Today · Form Master: Malam Kabir Hassan
                      </p>
                    </div>
                    <span className="rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold px-2.5 py-1 text-[11px]">
                      Session Submitted
                    </span>
                  </div>

                  {/* Attendance Roster Preview */}
                  <div className="space-y-2">
                    {[
                      {
                        name: "Fatima Usman",
                        no: "GISS/2026/1001",
                        status: "present",
                        rate: "98%",
                      },
                      {
                        name: "Abubakar Usman",
                        no: "GISS/2026/1002",
                        status: "present",
                        rate: "96%",
                      },
                      {
                        name: "Ahmad Bello",
                        no: "GISS/2026/1003",
                        status: "late",
                        rate: "90%",
                        note: "Arrived at 8:20am",
                      },
                      {
                        name: "Musa Ibrahim",
                        no: "GISS/2026/1004",
                        status: "absent",
                        rate: "72%",
                        alert: true,
                      },
                    ].map((row) => (
                      <div
                        key={row.no}
                        className={`flex items-center justify-between p-2.5 rounded-lg border text-xs ${
                          row.alert
                            ? "bg-amber-500/10 border-amber-500/30"
                            : "bg-card border-border/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-foreground">{row.name}</span>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {row.no}
                          </span>
                          {row.alert && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-medium">
                              <AlertCircle className="size-3" /> Under 75% Threshold
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {row.rate} term
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-bold uppercase text-[10px] ${
                              row.status === "present"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                                : row.status === "late"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                                  : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                            }`}
                          >
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                    <span>Summary: 34 Present · 1 Late · 1 Absent (36 Enrolled)</span>
                    <span className="font-semibold text-emerald-600">97.2% Daily Average</span>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: ASSESSMENTS & RESULTS SHOWCASE */}
          <TabsContent value="assessment" className="space-y-6">
            <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Award className="size-3.5" />
                    Standard 100-Mark Scale
                  </div>
                  <h3 className="text-2xl font-bold text-foreground">
                    Configurable Continuous Assessments & Examination Marks
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Distribute marks across multiple continuous assessments (CA1, CA2, assignments)
                    and terminal exams. Our grading engine validates scores and computes positions
                    automatically.
                  </p>
                  <ul className="space-y-2.5 text-xs text-foreground/90 pt-2">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Strict validation: positive max scores, non-empty names, uniqueness per
                        scheme
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Competition & dense ranking algorithms complying with ministry standards
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Role-governed results workflow: Draft &rarr; Calculated &rarr; Approved
                        &rarr; Published
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="lg:col-span-7 rounded-xl border bg-muted/30 p-4 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3 text-xs">
                    <div>
                      <p className="font-bold text-foreground">
                        Standard Secondary Assessment Scheme
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        Academic Session 2026/2027 · First Term
                      </p>
                    </div>
                    <span className="rounded bg-emerald-600 text-white font-bold px-2.5 py-1 text-[11px]">
                      Total: 100 / 100 Marks
                    </span>
                  </div>

                  {/* Components Breakdown */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg border bg-card p-2.5">
                      <p className="text-[10px] text-muted-foreground font-mono">SEQ 1</p>
                      <p className="text-sm font-bold text-foreground">CA 1</p>
                      <p className="text-xs font-semibold text-emerald-600 mt-1">10 Marks</p>
                    </div>
                    <div className="rounded-lg border bg-card p-2.5">
                      <p className="text-[10px] text-muted-foreground font-mono">SEQ 2</p>
                      <p className="text-sm font-bold text-foreground">CA 2</p>
                      <p className="text-xs font-semibold text-emerald-600 mt-1">10 Marks</p>
                    </div>
                    <div className="rounded-lg border bg-card p-2.5">
                      <p className="text-[10px] text-muted-foreground font-mono">SEQ 3</p>
                      <p className="text-sm font-bold text-foreground">Assignment</p>
                      <p className="text-xs font-semibold text-emerald-600 mt-1">10 Marks</p>
                    </div>
                    <div className="rounded-lg border bg-card p-2.5 border-emerald-500/40 bg-emerald-500/5">
                      <p className="text-[10px] text-muted-foreground font-mono">SEQ 4</p>
                      <p className="text-sm font-bold text-foreground">Terminal Exam</p>
                      <p className="text-xs font-semibold text-emerald-600 mt-1">70 Marks</p>
                    </div>
                  </div>

                  {/* Sample Subject Computation */}
                  <div className="rounded-lg border bg-card p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold border-b pb-1.5">
                      <span>Mathematics (JSS 2A) — Live Calculation Sample</span>
                      <span className="text-emerald-600">Grade Scale: WAEC/NECO Standard</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span>Fatima Usman (Total: 92.5/100)</span>
                      <span className="font-bold text-emerald-600">
                        Grade: A1 (Excellent) · 1st of 36
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                      <span>Ahmad Bello (Total: 84.0/100)</span>
                      <span className="font-medium text-foreground">
                        Grade: B2 (Very Good) · 2nd of 36
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: PARENT & STUDENT PORTAL */}
          <TabsContent value="portal" className="space-y-6">
            <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Smartphone className="size-3.5" />
                    Guardian Transparency
                  </div>
                  <h3 className="text-2xl font-bold text-foreground">
                    Connect Parents Directly to Academic Progress
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Guardians log into their own secure portal with one click to check attendance,
                    review scores, track outstanding fee invoices, and download approved report
                    cards.
                  </p>
                  <ul className="space-y-2.5 text-xs text-foreground/90 pt-2">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Instant visibility into multiple children across different classes from one
                        account
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Unpublished drafts remain strictly hidden until Exam Officer publishes
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>
                        Downloadable, tamper-evident digital terminal report cards with QR
                        verification
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="lg:col-span-7 rounded-xl border bg-muted/30 p-4 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3 text-xs">
                    <div>
                      <p className="font-bold text-foreground">
                        Guardian Portal — Alhaji Usman Garba
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        2 Children Enrolled at GISS
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 text-emerald-600 text-[10px]"
                    >
                      Active Guardian
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    <div className="rounded-lg border bg-card p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">
                          Child 1: Fatima Usman (JSS 2A)
                        </span>
                        <span className="text-emerald-600 font-bold">
                          Overall Average: 89.4% (1st)
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Attendance</p>
                          <p className="font-bold text-emerald-600">98% (Present)</p>
                        </div>
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Term Fees</p>
                          <p className="font-bold text-emerald-600">Paid in Full</p>
                        </div>
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Report Card</p>
                          <p className="font-bold text-emerald-600 flex items-center justify-center gap-1">
                            <Download className="size-3" /> Ready
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border bg-card p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">
                          Child 2: Abubakar Usman (JSS 1A)
                        </span>
                        <span className="text-foreground font-bold">
                          Overall Average: 82.1% (4th)
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Attendance</p>
                          <p className="font-bold text-emerald-600">96% (Present)</p>
                        </div>
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Term Fees</p>
                          <p className="font-bold text-emerald-600">Paid in Full</p>
                        </div>
                        <div className="p-2 rounded bg-muted/40">
                          <p className="text-[10px] text-muted-foreground">Report Card</p>
                          <p className="font-bold text-emerald-600 flex items-center justify-center gap-1">
                            <Download className="size-3" /> Ready
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  );
}
