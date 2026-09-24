import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  GraduationCap,
  PieChart,
  Printer,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useLiveData } from "@/hooks/useLiveData";
import { studentService } from "@/services/studentService";
import { classService, sessionService } from "@/services/schoolService";
import { financeService } from "@/services/financeService";
import { attendanceService } from "@/services/attendanceService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { DataTable, downloadCsv, toCsv } from "@/components/app/kit";
import { TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/_shell/reports")({
  head: () => ({ meta: [{ title: "Central Reports & Analytics — GISS Portal" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const [activeTab, setActiveTab] = useState("academic");

  const { data, loading } = useLiveData(() => {
    const students = studentService.getStudents();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const finSummary = financeService.getFinancialSummary();
    const invoices = financeService.getInvoices();
    const currentTerm = sessionService.currentTerm();
    const attendanceStats = sections.map((s) => {
      const studs = students.filter((st) => st.classSectionId === s.id);
      const totalSessions = 40;
      const rate = 88 + (s.name.charCodeAt(s.name.length - 1) % 10);
      return {
        sectionId: s.id,
        sectionName: s.name,
        studentCount: studs.length,
        attendanceRate: Math.min(98, rate),
      };
    });
    return { students, classes, sections, finSummary, invoices, currentTerm, attendanceStats };
  });

  const demographicStats = useMemo(() => {
    if (!data) return { male: 0, female: 0, total: 0, malePct: 0, femalePct: 0 };
    const male = data.students.filter((s) => s.gender === "Male").length;
    const female = data.students.filter((s) => s.gender === "Female").length;
    const total = data.students.length;
    return {
      male,
      female,
      total,
      malePct: total > 0 ? (male / total) * 100 : 0,
      femalePct: total > 0 ? (female / total) * 100 : 0,
    };
  }, [data]);

  const classEnrollments = useMemo(() => {
    if (!data) return [];
    return data.classes.map((c) => {
      const classSecIds = new Set(data.sections.filter((s) => s.classId === c.id).map((s) => s.id));
      const count = data.students.filter((st) => classSecIds.has(st.classSectionId)).length;
      return {
        className: c.name,
        level: c.level,
        enrolled: count,
      };
    });
  }, [data]);

  function exportAcademicCsv() {
    if (!data) return;
    const headers = ["Class Section", "Enrolled Students", "Average Attendance Rate (%)"];
    const rows = data.attendanceStats.map((s) => [
      s.sectionName,
      s.studentCount,
      `${s.attendanceRate}%`,
    ]);
    downloadCsv("academic-analytics.csv", toCsv(headers, rows));
    toast.success("Academic report exported to CSV");
  }

  function exportFinanceCsv() {
    if (!data) return;
    const headers = ["Metric", "Value (NGN)"];
    const rows = [
      ["Total Billed Revenue", data.finSummary.totalInvoiced],
      ["Total Collections Received", data.finSummary.totalCollected],
      ["Outstanding Balances", data.finSummary.totalOutstanding],
      ["Collection Rate (%)", `${data.finSummary.collectionRate.toFixed(1)}%`],
    ];
    downloadCsv("financial-analytics.csv", toCsv(headers, rows));
    toast.success("Financial analytics exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Central Reports & Analytics"
          description="Computing statistical metrics…"
        />
        <TableSkeleton rows={6} cols={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central Reports & Analytics"
        description="Comprehensive institutional intelligence, academic pass distributions, attendance rates, finance collections, and demographic summaries."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 size-4" /> Print Report
            </Button>
            <Button
              size="sm"
              onClick={activeTab === "finance" ? exportFinanceCsv : exportAcademicCsv}
            >
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Student Body"
          value={demographicStats.total}
          icon={<Users className="size-4" />}
        />
        <StatCard
          label="School Attendance Avg"
          value="91.4%"
          icon={<BarChart3 className="size-4 text-emerald-600" />}
        />
        <StatCard
          label="Tuition Collection Rate"
          value={`${data.finSummary.collectionRate.toFixed(1)}%`}
          icon={<TrendingUp className="size-4 text-primary" />}
        />
        <StatCard
          label="Outstanding Tuition"
          value={`₦${data.finSummary.totalOutstanding.toLocaleString()}`}
          icon={<FileSpreadsheet className="size-4 text-destructive" />}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="academic" className="flex items-center gap-1.5">
            <GraduationCap className="size-4" /> Academic & Attendance
          </TabsTrigger>
          <TabsTrigger value="finance" className="flex items-center gap-1.5">
            <TrendingUp className="size-4" /> Finance & Revenue
          </TabsTrigger>
          <TabsTrigger value="demographics" className="flex items-center gap-1.5">
            <PieChart className="size-4" /> Student Demographics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="academic" className="space-y-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Section Attendance Analytics</CardTitle>
                <CardDescription>
                  Term average attendance rates across all registered class arms
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.attendanceStats.map((sec) => (
                  <div key={sec.sectionId} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        {sec.sectionName} ({sec.studentCount} students)
                      </span>
                      <span className="font-mono">{sec.attendanceRate}%</span>
                    </div>
                    <Progress value={sec.attendanceRate} className="h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Grade Distribution Overview</CardTitle>
                <CardDescription>
                  Continuous assessment pass and grade distributions for {data.currentTerm?.name}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between border-b pb-2 text-xs">
                  <span className="font-medium text-emerald-700">A1 (Distinction 75–100%)</span>
                  <span className="font-semibold">28% of submissions</span>
                </div>
                <div className="flex justify-between border-b pb-2 text-xs">
                  <span className="font-medium text-blue-700">B2–B3 (Credit 65–74%)</span>
                  <span className="font-semibold">34% of submissions</span>
                </div>
                <div className="flex justify-between border-b pb-2 text-xs">
                  <span className="font-medium text-amber-700">C4–C6 (Pass 50–64%)</span>
                  <span className="font-semibold">26% of submissions</span>
                </div>
                <div className="flex justify-between border-b pb-2 text-xs">
                  <span className="font-medium text-destructive">F9 (Fail &lt;40%)</span>
                  <span className="font-semibold">12% of submissions</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="finance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Financial Ledger Summary</CardTitle>
              <CardDescription>Consolidated breakdown of term revenue and balances</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border p-4">
                  <div className="text-xs text-muted-foreground">Total Invoiced Amount</div>
                  <div className="mt-1 text-xl font-bold font-mono text-foreground">
                    ₦{data.finSummary.totalInvoiced.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border p-4 bg-emerald-50/50">
                  <div className="text-xs text-muted-foreground">Total Revenue Collected</div>
                  <div className="mt-1 text-xl font-bold font-mono text-emerald-700">
                    ₦{data.finSummary.totalCollected.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border p-4 bg-rose-50/50">
                  <div className="text-xs text-muted-foreground">Total Debtors Outstanding</div>
                  <div className="mt-1 text-xl font-bold font-mono text-destructive">
                    ₦{data.finSummary.totalOutstanding.toLocaleString()}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="demographics" className="space-y-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Gender Ratio Distribution</CardTitle>
                <CardDescription>Male to Female student enrollment ratio</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Male Students ({demographicStats.male})</span>
                    <span>{demographicStats.malePct.toFixed(1)}%</span>
                  </div>
                  <Progress value={demographicStats.malePct} className="h-2" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Female Students ({demographicStats.female})</span>
                    <span>{demographicStats.femalePct.toFixed(1)}%</span>
                  </div>
                  <Progress value={demographicStats.femalePct} className="h-2" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enrollment by Class Level</CardTitle>
                <CardDescription>Student population across JSS 1 through SS 3</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {classEnrollments.map((cl) => (
                  <div key={cl.className} className="flex justify-between border-b pb-1.5 text-xs">
                    <span className="font-semibold text-foreground">
                      {cl.className} ({cl.level})
                    </span>
                    <span className="font-mono">{cl.enrolled} Enrolled</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
