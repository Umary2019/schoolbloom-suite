import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { studentService, type StudentWithRelations } from "@/services/studentService";
import { sectionsFor, sectionOptions } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { DataTable, SelectField, downloadCsv } from "@/components/app/kit";
import { StudentFormDialog } from "@/components/app/StudentFormDialog";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_shell/students/")({
  head: () => ({ meta: [{ title: "Students — GISS Portal" }] }),
  component: StudentsPage,
});

type SortKey = "name" | "admission" | "class";

function StudentsPage() {
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("active");
  const [sort, setSort] = useState<SortKey>("name");
  const [creating, setCreating] = useState(false);
  const canEdit = hasRole("administrator");

  const { data, loading } = useLiveData(() => {
    const sections = sectionsFor(user);
    const allowed = new Set(sections.map((s) => s.id));
    return {
      sections,
      students: studentService.getStudents().filter((s) => allowed.has(s.classSectionId)),
    };
  }, [user?.id]);

  const rows = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    const list = data.students.filter(
      (s) =>
        (!term ||
          s.fullName.toLowerCase().includes(term) ||
          s.admissionNo.toLowerCase().includes(term)) &&
        (!section || s.classSectionId === section) &&
        (!gender || s.gender === gender) &&
        (!status || s.status === status),
    );
    const key = (s: StudentWithRelations) =>
      sort === "name" ? s.fullName : sort === "admission" ? s.admissionNo : s.sectionName;
    return list.sort((a, b) => key(a).localeCompare(key(b)));
  }, [data, q, section, gender, status, sort]);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${rows.length} student${rows.length === 1 ? "" : "s"} match your filters.`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                downloadCsv("students.csv", studentService.toCsv(rows));
                toast.success("CSV exported");
              }}
              disabled={!rows.length}
            >
              <Download className="mr-2 size-4" /> Export CSV
            </Button>
            {canEdit ? (
              <Button onClick={() => setCreating(true)}>
                <Plus className="mr-2 size-4" /> Add student
              </Button>
            ) : null}
          </>
        }
      />
      <Card className="gap-0 py-0">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search name or admission no."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search students"
            />
          </div>
          <SelectField
            value={section}
            onChange={setSection}
            options={sectionOptions(data?.sections ?? [])}
            allLabel="All classes"
          />
          <SelectField
            value={gender}
            onChange={setGender}
            options={[
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
            allLabel="All genders"
          />
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              value={status}
              onChange={setStatus}
              options={[
                { value: "active", label: "Active" },
                { value: "withdrawn", label: "Archived" },
                { value: "graduated", label: "Graduated" },
              ]}
              allLabel="Any status"
            />
            <SelectField
              value={sort}
              onChange={(v) => setSort(v as SortKey)}
              options={[
                { value: "name", label: "Sort: Name" },
                { value: "admission", label: "Sort: Adm. no" },
                { value: "class", label: "Sort: Class" },
              ]}
            />
          </div>
        </div>
        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={(r) =>
              navigate({ to: "/students/$studentId", params: { studentId: r.id } })
            }
            empty={
              <EmptyState
                title="No students found"
                description="Try clearing a filter or search term."
              />
            }
            columns={[
              {
                header: "Student",
                cell: (r) => (
                  <div>
                    <p className="font-medium">{r.fullName}</p>
                    <p className="text-xs text-muted-foreground sm:hidden">{r.sectionName}</p>
                  </div>
                ),
              },
              {
                header: "Admission no",
                cell: (r) => r.admissionNo,
                className: "whitespace-nowrap",
              },
              { header: "Class", cell: (r) => r.sectionName, className: "hidden sm:table-cell" },
              { header: "Gender", cell: (r) => r.gender, className: "hidden md:table-cell" },
              {
                header: "Guardian",
                cell: (r) => r.guardian?.name ?? "—",
                className: "hidden lg:table-cell",
              },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        )}
      </Card>
      {canEdit ? (
        <StudentFormDialog
          open={creating}
          onOpenChange={setCreating}
          onSaved={(id) => navigate({ to: "/students/$studentId", params: { studentId: id } })}
        />
      ) : null}
    </>
  );
}
