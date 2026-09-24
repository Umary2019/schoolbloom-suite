import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, GraduationCap } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { resultService } from "@/services/resultService";
import { studentService } from "@/services/studentService";
import { sessionService, subjectService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/my-results")({
  head: () => ({ meta: [{ title: "My Results — GISS Student Portal" }] }),
  component: MyResultsPage,
});

function MyResultsPage() {
  const { user } = useAuth();

  const { data, loading } = useLiveData(() => {
    if (!user?.linkedId) return null;
    const student = studentService.getStudent(user.linkedId);
    const results = resultService.getStudentResults(user.linkedId);
    const subjects = subjectService.getSubjects();
    const currentTerm = sessionService.currentTerm();
    const latestResult = currentTerm
      ? resultService.getStudentResult(user.linkedId, currentTerm.id)
      : results[0];

    return { student, results, latestResult, subjects, currentTerm };
  }, [user?.linkedId]);

  if (loading) return <TableSkeleton />;
  if (!data?.student) {
    return (
      <EmptyState
        title="Student account not linked"
        description="No student profile is linked to this account."
      />
    );
  }

  const { student, latestResult, subjects, currentTerm } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Results"
        description={`${student.fullName} (${student.admissionNo}) · Class: ${student.sectionName}`}
        actions={
          latestResult && (
            <Button asChild size="sm">
              <Link to="/report-cards/$studentId" params={{ studentId: student.id }}>
                <FileText className="mr-1.5 size-4" /> View Full Report Card
              </Link>
            </Button>
          )
        }
      />

      {!latestResult ? (
        <EmptyState
          title="Results have not been published yet"
          description="Your examination scores for this term are still being compiled and verified by school authorities."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Marks Scored"
              value={latestResult.totalScore}
              icon={GraduationCap}
            />
            <StatCard
              label="Overall Average"
              value={`${latestResult.average.toFixed(1)}%`}
              icon={GraduationCap}
            />
            <StatCard
              label="Class Position"
              value={ordinal(latestResult.position)}
              icon={GraduationCap}
            />
            <StatCard
              label="Subjects Passed"
              value={`${latestResult.passed} / ${latestResult.subjectCount}`}
              icon={GraduationCap}
            />
          </div>

          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  {currentTerm?.name ?? "Terminal Results"}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Subject-by-subject score breakdown
                </p>
              </div>
              <StatusBadge status={latestResult.status} />
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3 text-right">CA (30)</th>
                    <th className="px-4 py-3 text-right">Exam (70)</th>
                    <th className="px-4 py-3 text-right font-bold">Total</th>
                    <th className="px-4 py-3 text-center">Grade</th>
                    <th className="px-4 py-3 text-center">Position</th>
                    <th className="px-4 py-3 text-left">Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {latestResult.subjects.map((sub) => {
                    const subObj = subjects.find((s) => s.id === sub.subjectId);
                    return (
                      <tr key={sub.subjectId} className="border-b last:border-0 hover:bg-muted/10">
                        <td className="px-4 py-2.5 font-medium">
                          {subObj?.name ?? sub.subjectId.replace("sub-", "").toUpperCase()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{sub.caTotal}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{sub.examScore}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{sub.total}</td>
                        <td className="px-4 py-2.5 text-center font-bold">
                          <span
                            className={`rounded px-2 py-0.5 text-xs ${
                              sub.grade === "A"
                                ? "bg-emerald-100 text-emerald-800"
                                : sub.grade === "F"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-muted text-foreground"
                            }`}
                          >
                            {sub.grade}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center">{ordinal(sub.position)}</td>
                        <td className="px-4 py-2.5 text-xs">{sub.remark}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {latestResult.formMasterComment && (
              <div className="p-4 border-t bg-muted/20 text-xs">
                <span className="font-semibold text-foreground">Teacher Remark: </span>
                <span className="italic text-muted-foreground">
                  {latestResult.formMasterComment}
                </span>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
