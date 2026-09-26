import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  neutral: "bg-muted text-muted-foreground border-transparent",
  info: "bg-sky-100 text-sky-800 border-transparent dark:bg-sky-950 dark:text-sky-200",
  warn: "bg-amber-100 text-amber-900 border-transparent dark:bg-amber-950 dark:text-amber-200",
  success:
    "bg-emerald-100 text-emerald-900 border-transparent dark:bg-emerald-950 dark:text-emerald-200",
  danger: "bg-red-100 text-red-900 border-transparent dark:bg-red-950 dark:text-red-200",
  locked: "bg-slate-800 text-slate-100 border-transparent",
};

const MAP: Record<string, { label: string; tone: keyof typeof TONES }> = {
  // score submissions
  none: { label: "Not started", tone: "neutral" },
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Submitted", tone: "info" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  // results
  calculated: { label: "Calculated", tone: "info" },
  under_review: { label: "Under review", tone: "warn" },
  approved: { label: "Approved", tone: "success" },
  published: { label: "Published", tone: "success" },
  locked: { label: "Locked", tone: "locked" },
  reopened: { label: "Reopened", tone: "warn" },
  incomplete: { label: "Incomplete", tone: "danger" },
  generated: { label: "Generated", tone: "info" },
  // generic
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
  suspended: { label: "Suspended", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "warn" },
  graduated: { label: "Graduated", tone: "info" },
  open: { label: "Open", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
  archived: { label: "Archived", tone: "neutral" },
  empty: { label: "Not marked", tone: "neutral" },
  pending: { label: "Pending", tone: "warn" },
  enrolled: { label: "Enrolled", tone: "success" },
  promoted: { label: "Promoted", tone: "success" },
  repeated: { label: "Repeated", tone: "warn" },
  not_promoted: { label: "Not Promoted", tone: "danger" },
  // examinations & candidates
  scheduled: { label: "Scheduled", tone: "info" },
  in_progress: { label: "In Progress", tone: "warn" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  eligible: { label: "Eligible", tone: "success" },
  ineligible: { label: "Ineligible", tone: "danger" },
  exempt: { label: "Exempt", tone: "info" },
  malpractice: { label: "Malpractice", tone: "danger" },
  assigned: { label: "Assigned", tone: "info" },
  confirmed: { label: "Confirmed", tone: "success" },
  // attendance
  present: { label: "Present", tone: "success" },
  absent: { label: "Absent", tone: "danger" },
  late: { label: "Late", tone: "warn" },
  excused: { label: "Excused", tone: "info" },
  medical: { label: "Medical", tone: "info" },
  authorized: { label: "Authorized", tone: "info" },
  success: { label: "Success", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const entry = MAP[status] ?? { label: status, tone: "neutral" as const };
  return (
    <Badge variant="outline" className={cn("font-medium", TONES[entry.tone], className)}>
      {entry.label}
    </Badge>
  );
}
