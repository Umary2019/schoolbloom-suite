import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";

export function LandingFAQ() {
  const faqs = [
    {
      q: "Can SchoolBloom Suite support our existing curriculum and custom grading scale?",
      a: "Yes. SchoolBloom Suite supports national and international curricula including WAEC, NECO, Cambridge IGCSE, and British standards. You can configure custom 100-mark assessment schemes (e.g. CA1, CA2, assignments, projects, terminal exam) and adjust grading scale thresholds (A1 through F9) to match your school's exact policies.",
    },
    {
      q: "How does multi-school tenant isolation work across our campus network?",
      a: "SchoolBloom uses enterprise-grade PostgreSQL Row Level Security (RLS) directly inside Supabase. Each query and transaction is scoped strictly to the authenticated user's assigned school ID. Staff from School A (e.g. Gombe International) can never see, alter, or access student registers, attendance records, or financial data from School B (e.g. Kaduna Academy).",
    },
    {
      q: "Can teachers take attendance and enter scores on mobile phones?",
      a: "Absolutely. The entire user interface is fully responsive and optimized for touch devices. Teachers can mark morning roll calls or subject-specific period registers right from their smartphones in the classroom. Scores can be saved as drafts and submitted when ready.",
    },
    {
      q: "Can parents view continuous assessment scores and report cards before approval?",
      a: "No. Student scores and term results follow a strict multi-tier review workflow: Draft &rarr; Submitted &rarr; Verified &rarr; Approved &rarr; Published. Scores and report cards remain completely hidden from parents and students until the Exam Officer and Principal review, approve, and officially publish them.",
    },
    {
      q: "What happens if our school internet connection is slow or intermittently drops?",
      a: "SchoolBloom Suite is engineered with resilient optimistic local caches and offline fallback support. Critical attendance and score entries are stored locally so teachers are never interrupted by temporary network hiccups, and data syncs seamlessly once connectivity resumes.",
    },
    {
      q: "How do we migrate our existing student registers and historical data?",
      a: "SchoolBloom provides built-in CSV bulk import tools for students, guardians, teachers, classes, and subjects. Our onboarding team also provides white-glove migration assistance to ingest legacy spreadsheets or export data from previous software.",
    },
  ];

  return (
    <section id="faq" className="py-20 lg:py-28 bg-background">
      <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-4 mb-16">
          <Badge
            variant="outline"
            className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 uppercase tracking-widest text-[11px] font-semibold"
          >
            Got Questions?
          </Badge>
          <h2 className="text-3xl font-extrabold sm:text-4xl text-foreground text-balance">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
            Everything you need to know about implementing SchoolBloom Suite in your school.
          </p>
        </div>

        <Accordion type="single" collapsible className="w-full space-y-3">
          {faqs.map((f, i) => (
            <AccordionItem
              key={f.q}
              value={`item-${i}`}
              className="rounded-xl border border-border/70 bg-card px-5 py-1 transition-colors hover:border-emerald-500/40"
            >
              <AccordionTrigger className="text-left font-semibold text-sm sm:text-base text-foreground hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-xs sm:text-sm text-muted-foreground leading-relaxed pt-1 pb-4">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
