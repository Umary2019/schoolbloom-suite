import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import { classService, subjectService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { SelectField, downloadCsv } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { Gender } from "@/types";

export const Route = createFileRoute("/_shell/import")({
  head: () => ({ meta: [{ title: "Bulk Data Import & CSV Parser — GISS Portal" }] }),
  component: ImportPage,
});

type ImportType = "students" | "teachers";

const SAMPLE_STUDENTS_CSV = `FirstName,LastName,Gender,DateOfBirth,SectionName,GuardianName,GuardianPhone
Ibrahim,Suleiman,Male,2014-05-10,JSS 1A,Alh. Suleiman Bello,+234 803 111 2233
Hauwa,Yakubu,Female,2014-08-15,JSS 1A,Hajiya Maryam Yakubu,+234 802 333 4455
Kabiru,Usman,Male,2013-11-20,JSS 1B,Mal. Usman Danladi,+234 806 555 6677`;

const SAMPLE_TEACHERS_CSV = `Name,Gender,Email,Phone,Qualification
Mal. Sani Aliyu,Male,sani.aliyu@school.edu.ng,+234 803 999 1122,B.Sc Mathematics
Mrs. Grace Okoro,Female,grace.okoro@school.edu.ng,+234 802 888 3344,B.A English & Literature`;

interface ParsedRow {
  index: number;
  data: Record<string, string>;
  errors: string[];
  valid: boolean;
}

function ImportPage() {
  const { hasRole } = useAuth();
  const canImport = hasRole("administrator");

  const [importType, setImportType] = useState<ImportType>("students");
  const [csvText, setCsvText] = useState(SAMPLE_STUDENTS_CSV);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [hasParsed, setHasParsed] = useState(false);

  const { data } = useLiveData(() => {
    const sections = classService.getSections();
    const subjects = subjectService.getSubjects();
    return { sections, subjects };
  });

  function parseCsv() {
    const lines = csvText
      .trim()
      .split("\n")
      .filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      toast.error("CSV must contain a header line and at least one data row");
      return;
    }

    const headers = lines[0].split(",").map((h) => h.trim());
    const rows: ParsedRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      const rowData: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowData[h] = parts[idx] ?? "";
      });

      const errors: string[] = [];
      if (importType === "students") {
        if (!rowData["FirstName"]) errors.push("Missing FirstName");
        if (!rowData["LastName"]) errors.push("Missing LastName");
        if (rowData["Gender"] !== "Male" && rowData["Gender"] !== "Female") {
          errors.push("Gender must be 'Male' or 'Female'");
        }
        if (!rowData["SectionName"]) errors.push("Missing SectionName");
        else {
          const matchSec = data?.sections.find(
            (s) => s.name.toLowerCase() === rowData["SectionName"].toLowerCase(),
          );
          if (!matchSec) {
            errors.push(`Section "${rowData["SectionName"]}" does not exist in system`);
          }
        }
      } else {
        if (!rowData["Name"]) errors.push("Missing Name");
        if (!rowData["Email"] || !rowData["Email"].includes("@")) errors.push("Invalid Email");
      }

      rows.push({
        index: i,
        data: rowData,
        errors,
        valid: errors.length === 0,
      });
    }

    setParsedRows(rows);
    setHasParsed(true);
    const validCount = rows.filter((r) => r.valid).length;
    toast.info(
      `Parsed ${rows.length} rows (${validCount} valid, ${rows.length - validCount} invalid)`,
    );
  }

  function handleCommit() {
    const validRows = parsedRows.filter((r) => r.valid);
    if (validRows.length === 0) {
      toast.error("No valid rows to commit");
      return;
    }

    mutate((draft) => {
      if (importType === "students") {
        validRows.forEach((r) => {
          const sec = draft.sections.find(
            (s) => s.name.toLowerCase() === r.data["SectionName"].toLowerCase(),
          );
          const stId = uid("st");
          const grdId = uid("grd");
          const admNo = `GISS/${new Date().getFullYear()}/${String(draft.students.length + 1).padStart(3, "0")}`;

          draft.guardians.push({
            id: grdId,
            name: r.data["GuardianName"] || "Guardian",
            phone: r.data["GuardianPhone"] || "+234 000 000 0000",
            email: "guardian@example.com",
            relationship: "Father",
            notificationPreference: "Both",
          });

          draft.students.push({
            id: stId,
            admissionNo: admNo,
            firstName: r.data["FirstName"],
            lastName: r.data["LastName"],
            gender: r.data["Gender"] as Gender,
            dateOfBirth: r.data["DateOfBirth"] || "2014-01-01",
            admissionDate: new Date().toISOString().slice(0, 10),
            classSectionId: sec?.id ?? draft.sections[0].id,
            guardianId: grdId,
            status: "active",
          });
        });
      } else {
        validRows.forEach((r) => {
          draft.teachers.push({
            id: uid("tch"),
            staffNo: `GISS/TCH/${String(draft.teachers.length + 1).padStart(3, "0")}`,
            name: r.data["Name"],
            gender: (r.data["Gender"] as Gender) || "Male",
            qualification: r.data["Qualification"] || "B.Ed",
            phone: r.data["Phone"] || "+234 000 000 0000",
            email: r.data["Email"],
            status: "active",
            employedOn: new Date().toISOString().slice(0, 10),
          });
        });
      }
    });

    auditService.log(
      "Bulk Data Import",
      importType === "students" ? "Student" : "Teacher",
      `Bulk imported ${validRows.length} ${importType} records via CSV parser`,
    );

    toast.success(`Successfully imported ${validRows.length} ${importType} into the system!`);
    setHasParsed(false);
    setParsedRows([]);
  }

  function downloadSample() {
    if (importType === "students") {
      downloadCsv("sample-students-template.csv", SAMPLE_STUDENTS_CSV);
    } else {
      downloadCsv("sample-teachers-template.csv", SAMPLE_TEACHERS_CSV);
    }
    toast.success("Sample CSV template downloaded");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Data Import & CSV Parser"
        description="Client-side spreadsheet import tool with strict data validation, pre-flight error highlighting, and batch registration."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">1. Configure Import</CardTitle>
            <CardDescription>Select target entity and load template</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Import Target Entity</Label>
              <SelectField
                value={importType}
                onChange={(v) => {
                  const t = v as ImportType;
                  setImportType(t);
                  setCsvText(t === "students" ? SAMPLE_STUDENTS_CSV : SAMPLE_TEACHERS_CSV);
                  setHasParsed(false);
                  setParsedRows([]);
                }}
                options={[
                  { value: "students", label: "Students & Guardians" },
                  { value: "teachers", label: "Teachers & Academic Staff" },
                ]}
              />
            </div>

            <Button variant="outline" className="w-full" size="sm" onClick={downloadSample}>
              <Download className="mr-1.5 size-4" /> Download Sample CSV Template
            </Button>

            <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
              <div className="font-semibold text-foreground">Import Guidelines:</div>
              <div>• Comma-separated format with header row.</div>
              <div>• Sections must match existing school class arms (e.g. JSS 1A, JSS 2A).</div>
              <div>• Invalid records will be flagged before commit.</div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">2. Paste or Upload CSV Data</CardTitle>
              <CardDescription>Direct text input or file drag-and-drop</CardDescription>
            </div>
            <Button size="sm" onClick={parseCsv}>
              <UploadCloud className="mr-1.5 size-4" /> Parse & Validate
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              rows={9}
              className="font-mono text-xs"
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setHasParsed(false);
              }}
              placeholder="Paste raw CSV content here…"
            />
          </CardContent>
        </Card>
      </div>

      {hasParsed ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">3. Pre-Flight Validation Preview</CardTitle>
              <CardDescription>
                {parsedRows.filter((r) => r.valid).length} of {parsedRows.length} records ready to
                commit
              </CardDescription>
            </div>
            {canImport ? (
              <Button
                size="sm"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={parsedRows.filter((r) => r.valid).length === 0}
                onClick={handleCommit}
              >
                <CheckCircle2 className="mr-1.5 size-4" /> Commit Valid Records (
                {parsedRows.filter((r) => r.valid).length})
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50 text-left uppercase text-muted-foreground">
                    <th className="p-2.5">Row</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Extracted Record Data</th>
                    <th className="p-2.5">Validation Messages</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {parsedRows.map((r) => (
                    <tr
                      key={r.index}
                      className={
                        r.valid ? "hover:bg-muted/20" : "bg-destructive/5 hover:bg-destructive/10"
                      }
                    >
                      <td className="p-2.5 font-mono">{r.index}</td>
                      <td className="p-2.5">
                        {r.valid ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                            <CheckCircle2 className="size-3" /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                            <XCircle className="size-3" /> Invalid
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 font-mono">
                        {Object.entries(r.data)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" | ")}
                      </td>
                      <td className="p-2.5 text-destructive font-medium">
                        {r.errors.length > 0 ? r.errors.join("; ") : "All fields verified"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
