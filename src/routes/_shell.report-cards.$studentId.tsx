import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, GraduationCap, Printer } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { studentService } from "@/services/studentService";
import { resultService } from "@/services/resultService";
import { attendanceService } from "@/services/attendanceService";
import { settingsService, sessionService, subjectService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { fmtDate } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/report-cards/$studentId")({
  head: () => ({ meta: [{ title: "Student Report Card — GISS Portal" }] }),
  component: ReportCardDetailPage,
});

function ReportCardDetailPage() {
  const { studentId } = Route.useParams();
  const { user } = useAuth();

  const { data, loading } = useLiveData(() => {
    const student = studentService.getStudent(studentId);
    if (!student) return null;

    const school = settingsService.getSchool();
    const session = sessionService.currentSession();
    const term = sessionService.currentTerm();
    const subjects = subjectService.getSubjects();
    const result = term ? resultService.getStudentResult(studentId, term.id) : undefined;
    const attendance = attendanceService.getStudentAttendance(studentId);
    const classResults = term ? resultService.getClassResults(student.classSectionId, term.id) : [];

    return {
      student,
      school,
      session,
      term,
      result,
      attendance,
      subjects,
      classRosterCount: classResults.length,
    };
  }, [studentId]);

  if (loading) return <TableSkeleton />;
  if (!data?.student) {
    return (
      <EmptyState
        title="Student not found"
        action={
          <Button asChild variant="outline">
            <Link to="/report-cards">Back to report cards</Link>
          </Button>
        }
      />
    );
  }

  const { student, school, session, term, result, attendance, subjects, classRosterCount } = data;

  return (
    <div className="space-y-6">
      <div className="no-print flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/report-cards">
            <ArrowLeft className="mr-1 size-4" /> Back to Report Cards
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          {result && <StatusBadge status={result.status} />}
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 size-4" /> Print / Save as PDF
          </Button>
        </div>
      </div>

      {!result ? (
        <EmptyState
          title="Results have not been computed yet"
          description="The examination results for this term have not been calculated or published by the school administration."
        />
      ) : (
        <Card className="max-w-4xl mx-auto p-8 bg-card text-card-foreground shadow-md print:shadow-none print:border-none print:p-0">
          {/* Official School Header */}
          <div className="border-b-2 border-primary/20 pb-6 text-center space-y-2">
            <div className="flex justify-center items-center gap-3">
              <span className="grid size-12 place-items-center rounded-lg bg-primary text-primary-foreground font-black text-xl tracking-wider">
                {school.logoText}
              </span>
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                  {school.name}
                </h1>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Motto: &quot;{school.motto}&quot;
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {school.address} · Tel: {school.phone} · Email: {school.email}
            </p>
            <div className="inline-block rounded-full bg-primary/10 px-4 py-1 text-xs font-bold text-primary uppercase tracking-widest mt-2">
              Continuous Assessment & Examination Terminal Report Card
            </div>
          </div>

          {/* Academic & Student Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b text-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Student Name</p>
              <p className="font-bold text-base mt-0.5">{student.fullName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Admission No</p>
              <p className="font-mono font-bold mt-0.5">{student.admissionNo}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Class Arm</p>
              <p className="font-bold mt-0.5">{student.sectionName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Gender</p>
              <p className="font-medium mt-0.5">{student.gender}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">
                Academic Session
              </p>
              <p className="font-semibold mt-0.5">{session?.name ?? "2026/2027"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Academic Term</p>
              <p className="font-semibold mt-0.5">{term?.name ?? "First Term"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Class Position</p>
              <p className="font-extrabold text-primary text-base mt-0.5">
                {ordinal(result.position)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  of {classRosterCount}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-medium">Attendance Rate</p>
              <p className="font-bold mt-0.5">{attendance.percentage}%</p>
            </div>
          </div>

          {/* Scores Table */}
          <div className="py-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
              Academic Performance Record
            </h2>
            <div className="overflow-x-auto border rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/60 text-left uppercase text-muted-foreground font-semibold">
                    <th className="p-2.5">Subject</th>
                    <th className="p-2.5 text-right">CA (30)</th>
                    <th className="p-2.5 text-right">Exam (70)</th>
                    <th className="p-2.5 text-right font-bold">Total (100)</th>
                    <th className="p-2.5 text-center">Grade</th>
                    <th className="p-2.5 text-center">Subject Pos</th>
                    <th className="p-2.5 text-left">Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {result.subjects.map((s) => {
                    const subjectObj = subjects.find((x) => x.id === s.subjectId);
                    return (
                      <tr key={s.subjectId} className="border-b last:border-0 hover:bg-muted/10">
                        <td className="p-2.5 font-medium">
                          {subjectObj?.name ?? s.subjectId.replace("sub-", "").toUpperCase()}
                        </td>
                        <td className="p-2.5 text-right font-mono">{s.caTotal}</td>
                        <td className="p-2.5 text-right font-mono">{s.examScore}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-sm">{s.total}</td>
                        <td className="p-2.5 text-center font-bold">{s.grade}</td>
                        <td className="p-2.5 text-center">{ordinal(s.position)}</td>
                        <td className="p-2.5">{s.remark}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Performance Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-muted/30 border text-center text-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase">Total Marks</p>
              <p className="text-xl font-bold font-mono mt-1">{result.totalScore}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Average Score</p>
              <p className="text-xl font-bold font-mono mt-1 text-primary">
                {result.average.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Passed / Failed</p>
              <p className="text-lg font-bold mt-1">
                <span className="text-emerald-600">{result.passed}</span> /{" "}
                <span className="text-red-600">{result.failed}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Overall Rank</p>
              <p className="text-xl font-extrabold mt-1">{ordinal(result.position)}</p>
            </div>
          </div>

          {/* Comments Section */}
          <div className="grid gap-4 sm:grid-cols-2 pt-6 text-xs">
            <div className="rounded-lg border p-3 bg-muted/10 space-y-1">
              <p className="font-bold text-foreground">Form Master&apos;s Remark:</p>
              <p className="text-muted-foreground italic">
                {result.formMasterComment || "A very commendable performance this term."}
              </p>
            </div>
            <div className="rounded-lg border p-3 bg-muted/10 space-y-1">
              <p className="font-bold text-foreground">Principal&apos;s Remark:</p>
              <p className="text-muted-foreground italic">
                {result.principalComment || "Promoted with flying colours. Keep it up."}
              </p>
            </div>
          </div>

          {/* Signatures & School Stamp */}
          <div className="grid grid-cols-3 gap-6 pt-12 text-center text-xs">
            <div>
              <div className="border-b border-muted-foreground/40 pb-1 mb-1 font-signature text-sm font-semibold">
                Form Master
              </div>
              <p className="text-muted-foreground">Class Teacher Signature</p>
            </div>
            <div>
              <div className="border-b border-muted-foreground/40 pb-1 mb-1 font-mono text-xs">
                {new Date().toLocaleDateString("en-NG", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </div>
              <p className="text-muted-foreground">Date Issued</p>
            </div>
            <div>
              <div className="border-b border-muted-foreground/40 pb-1 mb-1 font-signature text-sm font-semibold">
                Dr. Ibrahim Danjuma
              </div>
              <p className="text-muted-foreground">Principal&apos;s Signature / Stamp</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
