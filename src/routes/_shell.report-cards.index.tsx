import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { FileText, Play, Printer } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { reportCardService } from "@/services/reportCardService";
import { resultService } from "@/services/resultService";
import { studentService } from "@/services/studentService";
import { sessionService } from "@/services/schoolService";
import { sectionsFor, sectionOptions, linkedStudents } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, fmtDate, SelectField } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/report-cards/")({
  head: () => ({ meta: [{ title: "Report Cards — GISS Portal" }] }),
  component: ReportCardsListPage,
});

function ReportCardsListPage() {
  const { user } = useAuth();
  const [selectedSection, setSelectedSection] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const isFamily = user?.role === "parent" || user?.role === "student";
    const term = sessionService.currentTerm();
    const sections = sectionsFor(user);
    const activeSection = selectedSection || sections[0]?.id || "";

    if (isFamily) {
      const myStudents = linkedStudents(user);
      const rows = myStudents.map((st) => {
        const res = term ? resultService.getStudentResult(st.id, term.id) : undefined;
        return {
          id: st.id,
          studentName: `${st.firstName} ${st.lastName}`,
          admissionNo: st.admissionNo,
          sectionName: sections.find((s) => s.id === st.classSectionId)?.name ?? "—",
          average: res ? `${res.average.toFixed(1)}%` : "—",
          position: res ? ordinal(res.position) : "—",
          status: res?.status ?? "draft",
          ready: res && ["published", "locked"].includes(res.status),
        };
      });
      return { isFamily: true, rows, sections: [], activeSection: "", term };
    }

    const students = studentService.getBySection(activeSection);
    const rows = students.map((st) => {
      const res = term ? resultService.getStudentResult(st.id, term.id) : undefined;
      return {
        id: st.id,
        studentName: st.fullName,
        admissionNo: st.admissionNo,
        sectionName: st.sectionName,
        average: res ? `${res.average.toFixed(1)}%` : "—",
        position: res ? ordinal(res.position) : "—",
        status: res?.status ?? "draft",
        ready: !!res,
      };
    });

    return { isFamily: false, rows, sections, activeSection, term };
  }, [user?.id, selectedSection]);

  async function handleGenerateAll() {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      const count = await reportCardService.generateForClass(data.activeSection, data.term.id);
      toast.success(`Generated ${count} report cards for this class`);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate report cards");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Terminal Report Cards"
        description="Official school terminal continuous assessment and examination report cards."
        actions={
          !data?.isFamily && (
            <Button size="sm" onClick={handleGenerateAll} disabled={busy || !data?.rows.length}>
              <Play className="mr-1.5 size-4" /> Generate All for Class
            </Button>
          )
        }
      />

      {!data?.isFamily && (
        <Card className="p-4">
          <div className="max-w-xs">
            <label className="text-xs font-medium text-muted-foreground">Select Class Arm</label>
            <div className="mt-1">
              <SelectField
                value={selectedSection || data?.sections[0]?.id || ""}
                onChange={setSelectedSection}
                options={sectionOptions(data?.sections ?? [])}
              />
            </div>
          </div>
        </Card>
      )}

      <Card className="gap-0 py-0">
        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={data?.rows ?? []}
            rowKey={(r) => r.id}
            empty={<EmptyState title="No report cards found for this selection." />}
            columns={[
              {
                header: "Student",
                cell: (r) => (
                  <div>
                    <p className="font-semibold text-foreground">{r.studentName}</p>
                    <p className="text-xs text-muted-foreground font-mono">{r.admissionNo}</p>
                  </div>
                ),
              },
              { header: "Class", cell: (r) => r.sectionName },
              {
                header: "Average",
                cell: (r) => <span className="font-mono font-semibold">{r.average}</span>,
              },
              { header: "Position", cell: (r) => <span className="font-bold">{r.position}</span> },
              { header: "Result Status", cell: (r) => <StatusBadge status={r.status} /> },
              {
                header: "Action",
                cell: (r) => (
                  <Button asChild size="sm" variant="outline" disabled={!r.ready}>
                    <Link to="/report-cards/$studentId" params={{ studentId: r.id }}>
                      <FileText className="mr-1.5 size-3.5" /> View Report
                    </Link>
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
