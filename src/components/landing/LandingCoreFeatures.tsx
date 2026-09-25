import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  Layers,
  ShieldCheck,
  Users2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function LandingCoreFeatures() {
  const features = [
    {
      icon: CalendarCheck,
      tag: "Live Attendance",
      title: "Real-Time Daily & Period Attendance",
      description:
        "Take morning rolls or subject-specific period attendance in seconds. Automatic calculation of attendance rates with warnings for chronic absenteeism (<75%).",
      highlight: "Daily & Period Rolls",
    },
    {
      icon: Award,
      tag: "Academic Core",
      title: "Continuous Assessment (CA) Engine",
      description:
        "Flexible 100-mark assessment schemes (CA1, CA2, assignments, exam). Real-time component validation, sequence ordering, and customizable grading scales.",
      highlight: "100-Mark Schemas",
    },
    {
      icon: GraduationCap,
      tag: "Automated Grading",
      title: "Automated Results & Competition Ranking",
      description:
        "Instant calculation of student positions using dense and standard competition ranking. Produces verified, printable terminal report cards with teacher remarks.",
      highlight: "WAEC / NECO Ready",
    },
    {
      icon: ShieldCheck,
      tag: "Enterprise Security",
      title: "Multi-School Tenant Isolation",
      description:
        "Native PostgreSQL Row Level Security (RLS) guarantees absolute boundary isolation between campuses. No cross-tenant data leaks or unauthorized modifications.",
      highlight: "Supabase RLS",
    },
    {
      icon: Users2,
      tag: "Stakeholder Access",
      title: "Dedicated Parent & Student Portals",
      description:
        "Give parents real-time visibility into their children's daily attendance, published assessment scores, disciplinary records, and financial fee status.",
      highlight: "Mobile Friendly",
    },
    {
      icon: CreditCard,
      tag: "School Operations",
      title: "Finance & Fee Collection Management",
      description:
        "Generate fee structures, issue student invoices, record partial or full payments, and track outstanding balances with audit-proof transaction records.",
      highlight: "Zero Leakage",
    },
    {
      icon: BookOpen,
      tag: "Facilities",
      title: "Library, Hostel & Transport Modules",
      description:
        "Track book borrowings and returns, allocate hostel beds and dormitories, and manage school bus fleets with driver assignments and route tracking.",
      highlight: "All-in-One ERP",
    },
    {
      icon: Layers,
      tag: "Administration",
      title: "Academic Sessions & Class Management",
      description:
        "Effortlessly manage academic terms, classes, sections, subject assignments, and teacher schedules with automated promotion workflows.",
      highlight: "Streamlined Admin",
    },
  ];

  return (
    <section id="features" className="py-20 lg:py-28 bg-background">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <Badge
            variant="outline"
            className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 uppercase tracking-widest text-[11px] font-semibold"
          >
            System Capabilities
          </Badge>
          <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground text-balance">
            Everything Your School Needs to Operate at Peak Performance
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg">
            Purpose-built for African secondary schools, colleges, and multi-campus networks.
            Engineered for speed, offline resilience, and bulletproof security.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="group relative rounded-2xl border border-border/70 bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/50 hover:shadow-lg hover:shadow-emerald-500/5 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                      {f.highlight}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-bold text-base text-foreground leading-snug">{f.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{f.description}</p>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-border/40">
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 group-hover:underline">
                    Explore feature &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
