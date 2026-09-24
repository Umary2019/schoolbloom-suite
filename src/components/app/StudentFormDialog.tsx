import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { getDb } from "@/lib/db";
import { studentService } from "@/services/studentService";
import { auditService } from "@/services/auditService";
import type { Gender, Student } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "./kit";

const blank = {
  firstName: "",
  lastName: "",
  otherName: "",
  gender: "Male" as Gender,
  dateOfBirth: "2013-01-01",
  admissionDate: new Date().toISOString().slice(0, 10),
  classSectionId: "",
  guardianId: "",
  address: "",
};

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  student?: Student;
  onSaved?: (id: string) => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof blank, string>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      student
        ? {
            ...blank,
            ...student,
            otherName: student.otherName ?? "",
            address: student.address ?? "",
          }
        : blank,
    );
  }, [open, student]);

  const db = open ? getDb() : null;
  const set = (k: keyof typeof blank) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const e: Partial<Record<keyof typeof blank, string>> = {};
    if (!form.firstName.trim()) e.firstName = "First name is required.";
    if (!form.lastName.trim()) e.lastName = "Last name is required.";
    if (!form.classSectionId) e.classSectionId = "Choose a class.";
    if (!form.guardianId) e.guardianId = "Choose a guardian.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (student) {
        await studentService.updateStudent(student.id, form);
        auditService.record({
          userId: user!.id,
          userName: user!.name,
          action: "Student Updated",
          entity: "Student",
          description: `${form.firstName} ${form.lastName} updated`,
          before: student,
          after: form,
        });
        toast.success("Student updated");
        onSaved?.(student.id);
      } else {
        const id = await studentService.createStudent({ ...form, status: "active" });
        auditService.record({
          userId: user!.id,
          userName: user!.name,
          action: "Student Created",
          entity: "Student",
          description: `${form.firstName} ${form.lastName} admitted`,
          after: form,
        });
        toast.success("Student created");
        onSaved?.(id);
      }
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof blank, label: string, type = "text") => (
    <div className="grid gap-1.5">
      <Label htmlFor={`sf-${k}`}>{label}</Label>
      <Input
        id={`sf-${k}`}
        type={type}
        value={form[k]}
        onChange={(e) => set(k)(e.target.value)}
        aria-invalid={!!errors[k]}
      />
      {errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{student ? "Edit student" : "Add student"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("firstName", "First name")}
          {field("lastName", "Last name")}
          {field("otherName", "Other name")}
          <SelectField
            label="Gender"
            value={form.gender}
            onChange={set("gender")}
            options={[
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
          />
          {field("dateOfBirth", "Date of birth", "date")}
          {field("admissionDate", "Admission date", "date")}
          <div>
            <SelectField
              label="Class"
              value={form.classSectionId}
              onChange={set("classSectionId")}
              options={(db?.sections ?? []).map((s) => ({ value: s.id, label: s.name }))}
            />
            {errors.classSectionId ? (
              <p className="mt-1 text-xs text-destructive">{errors.classSectionId}</p>
            ) : null}
          </div>
          <div>
            <SelectField
              label="Guardian"
              value={form.guardianId}
              onChange={set("guardianId")}
              options={(db?.guardians ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
            {errors.guardianId ? (
              <p className="mt-1 text-xs text-destructive">{errors.guardianId}</p>
            ) : null}
          </div>
          <div className="sm:col-span-2">{field("address", "Home address")}</div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save student"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
