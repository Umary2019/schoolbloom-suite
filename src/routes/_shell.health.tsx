import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, Download, HeartPulse, Plus, Search, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { operationsService } from "@/services/operationsService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MedicalIncident, StudentHealthProfile } from "@/types";

export const Route = createFileRoute("/_shell/health")({
  head: () => ({ meta: [{ title: "Health & Sick Bay Management — GISS Portal" }] }),
  component: HealthPage,
});

const blankProfile = {
  studentId: "",
  bloodGroup: "O+" as StudentHealthProfile["bloodGroup"],
  genotype: "AA" as StudentHealthProfile["genotype"],
  allergiesStr: "",
  chronicConditions: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  immunizationStatus: "Complete" as StudentHealthProfile["immunizationStatus"],
  medicalNotes: "",
};

const blankIncident = {
  studentId: "",
  date: new Date().toISOString().slice(0, 10),
  symptoms: "",
  treatmentGiven: "",
  administeredBy: "Nurse Maryam Garba",
  admittedToSickBay: false,
  parentContacted: false,
};

function HealthPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "teacher", "form_master");

  const [q, setQ] = useState("");
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileForm, setProfileForm] = useState(blankProfile);

  const [incidentDialogOpen, setIncidentDialogOpen] = useState(false);
  const [incidentForm, setIncidentForm] = useState(blankIncident);

  const { data, loading, refresh } = useLiveData(() => {
    const healthProfiles = operationsService.getHealthProfiles();
    const incidents = operationsService.getMedicalIncidents();
    const students = studentService.getStudents();
    return { healthProfiles, incidents, students };
  });

  const filteredProfiles = useMemo(() => {
    if (!data) return [];
    return data.healthProfiles.filter((p) => {
      const st = data.students.find((s) => s.id === p.studentId);
      if (!st) return false;
      const text =
        `${st.firstName} ${st.lastName} ${st.admissionNo} ${p.bloodGroup} ${p.genotype}`.toLowerCase();
      return !q || text.includes(q.toLowerCase());
    });
  }, [data, q]);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profileForm.studentId) {
      toast.error("Please select a student");
      return;
    }

    const allergies = profileForm.allergiesStr
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    operationsService.saveHealthProfile({
      studentId: profileForm.studentId,
      bloodGroup: profileForm.bloodGroup,
      genotype: profileForm.genotype,
      allergies,
      chronicConditions: profileForm.chronicConditions || undefined,
      emergencyContactName: profileForm.emergencyContactName,
      emergencyContactPhone: profileForm.emergencyContactPhone,
      immunizationStatus: profileForm.immunizationStatus,
      medicalNotes: profileForm.medicalNotes || undefined,
    });

    toast.success("Health profile saved");
    setProfileDialogOpen(false);
    setProfileForm(blankProfile);
    refresh();
  }

  function handleLogIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!incidentForm.studentId || !incidentForm.symptoms.trim()) {
      toast.error("Student and symptoms are required");
      return;
    }

    operationsService.logMedicalIncident(incidentForm);
    toast.success("Medical clinic visit logged");
    setIncidentDialogOpen(false);
    setIncidentForm(blankIncident);
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Admission No",
      "Student Name",
      "Blood Group",
      "Genotype",
      "Allergies",
      "Emergency Phone",
    ];
    const rows = filteredProfiles.map((p) => {
      const st = data.students.find((s) => s.id === p.studentId);
      return [
        st?.admissionNo ?? p.studentId,
        st ? `${st.firstName} ${st.lastName}` : "",
        p.bloodGroup,
        p.genotype,
        p.allergies.join("; "),
        p.emergencyContactPhone,
      ];
    });
    downloadCsv("student-health-profiles.csv", toCsv(headers, rows));
    toast.success("Health profiles exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Health & Sick Bay" description="Loading medical registry…" />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Health & Sick Bay Registry"
        description="Medical profiles, blood groups, genotypes, allergies, and school clinic treatment records."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIncidentForm({ ...blankIncident, studentId: data.students[0]?.id ?? "" });
                    setIncidentDialogOpen(true);
                  }}
                >
                  <Activity className="mr-1.5 size-4" /> Log Clinic Visit
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setProfileForm({
                      ...blankProfile,
                      studentId: data.students[0]?.id ?? "",
                      emergencyContactName: "Guardian Contact",
                      emergencyContactPhone: "+234 800 000 0000",
                    });
                    setProfileDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" /> New Health Profile
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue="profiles" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profiles" className="flex items-center gap-1.5">
            <HeartPulse className="size-4" /> Health Profiles ({data.healthProfiles.length})
          </TabsTrigger>
          <TabsTrigger value="visits" className="flex items-center gap-1.5">
            <Stethoscope className="size-4" /> Sick Bay Visits ({data.incidents.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profiles" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="relative max-w-sm">
                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search student or blood group…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-9"
                />
              </div>

              <DataTable
                rows={filteredProfiles}
                rowKey={(p) => p.id}
                empty={
                  <EmptyState
                    icon={<HeartPulse className="size-10" />}
                    title="No health profiles registered"
                    description="Click 'New Health Profile' above to add emergency and medical details."
                  />
                }
                columns={[
                  {
                    header: "Student",
                    cell: (p) => {
                      const st = data.students.find((s) => s.id === p.studentId);
                      return st ? (
                        <div>
                          <div className="font-semibold text-foreground">
                            {st.firstName} {st.lastName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{st.admissionNo}</div>
                        </div>
                      ) : (
                        p.studentId
                      );
                    },
                  },
                  {
                    header: "Blood / Genotype",
                    cell: (p) => (
                      <div className="flex gap-1.5 font-mono text-xs">
                        <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                          {p.bloodGroup}
                        </span>
                        <span className="rounded bg-muted px-2 py-0.5 font-semibold">
                          {p.genotype}
                        </span>
                      </div>
                    ),
                  },
                  {
                    header: "Allergies & Conditions",
                    cell: (p) => (
                      <div className="text-xs">
                        <div>
                          {p.allergies.length > 0 ? p.allergies.join(", ") : "None reported"}
                        </div>
                        {p.chronicConditions ? (
                          <div className="text-[11px] text-amber-700">{p.chronicConditions}</div>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    header: "Emergency Contact",
                    cell: (p) => (
                      <div className="text-xs">
                        <div className="font-medium text-foreground">{p.emergencyContactName}</div>
                        <div className="text-muted-foreground">{p.emergencyContactPhone}</div>
                      </div>
                    ),
                  },
                  {
                    header: "Immunization",
                    cell: (p) => (
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-semibold ${
                          p.immunizationStatus === "Complete"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {p.immunizationStatus}
                      </span>
                    ),
                  },
                  {
                    header: "Edit",
                    cell: (p) =>
                      canManage ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => {
                            setProfileForm({
                              studentId: p.studentId,
                              bloodGroup: p.bloodGroup,
                              genotype: p.genotype,
                              allergiesStr: p.allergies.join(", "),
                              chronicConditions: p.chronicConditions ?? "",
                              emergencyContactName: p.emergencyContactName,
                              emergencyContactPhone: p.emergencyContactPhone,
                              immunizationStatus: p.immunizationStatus,
                              medicalNotes: p.medicalNotes ?? "",
                            });
                            setProfileDialogOpen(true);
                          }}
                        >
                          Edit Profile
                        </Button>
                      ) : null,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="visits" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={data.incidents}
                rowKey={(m) => m.id}
                empty={
                  <EmptyState
                    icon={<Stethoscope className="size-10" />}
                    title="No clinic visits logged"
                    description="Sick bay consultations will appear here."
                  />
                }
                columns={[
                  {
                    header: "Date",
                    cell: (m) => <span className="font-mono text-xs">{fmtDate(m.date)}</span>,
                  },
                  {
                    header: "Student",
                    cell: (m) => {
                      const st = data.students.find((s) => s.id === m.studentId);
                      return st
                        ? `${st.firstName} ${st.lastName} (${st.admissionNo})`
                        : m.studentId;
                    },
                  },
                  {
                    header: "Symptoms / Complaint",
                    cell: (m) => <span className="font-medium text-foreground">{m.symptoms}</span>,
                  },
                  {
                    header: "Treatment Administered",
                    cell: (m) => (
                      <span className="text-xs text-muted-foreground">{m.treatmentGiven}</span>
                    ),
                  },
                  {
                    header: "Sick Bay Admitted",
                    cell: (m) =>
                      m.admittedToSickBay ? (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                          Admitted
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Discharged</span>
                      ),
                  },
                  {
                    header: "Attending Staff",
                    cell: (m) => <span className="text-xs">{m.administeredBy}</span>,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Profile Dialog */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Save Student Health Profile</DialogTitle>
            <DialogDescription>
              Record clinical genotype, blood group, allergies, and emergency response contacts.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <Label>Student</Label>
              <SelectField
                value={profileForm.studentId}
                onChange={(v) => setProfileForm({ ...profileForm, studentId: v })}
                options={data.students.map((s) => ({
                  value: s.id,
                  label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                }))}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Blood Group</Label>
                <SelectField
                  value={profileForm.bloodGroup}
                  onChange={(v) =>
                    setProfileForm({
                      ...profileForm,
                      bloodGroup: v as StudentHealthProfile["bloodGroup"],
                    })
                  }
                  options={[
                    { value: "O+", label: "O+" },
                    { value: "O-", label: "O-" },
                    { value: "A+", label: "A+" },
                    { value: "A-", label: "A-" },
                    { value: "B+", label: "B+" },
                    { value: "B-", label: "B-" },
                    { value: "AB+", label: "AB+" },
                    { value: "AB-", label: "AB-" },
                  ]}
                />
              </div>

              <div>
                <Label>Genotype</Label>
                <SelectField
                  value={profileForm.genotype}
                  onChange={(v) =>
                    setProfileForm({
                      ...profileForm,
                      genotype: v as StudentHealthProfile["genotype"],
                    })
                  }
                  options={[
                    { value: "AA", label: "AA" },
                    { value: "AS", label: "AS" },
                    { value: "SS", label: "SS" },
                    { value: "AC", label: "AC" },
                  ]}
                />
              </div>

              <div>
                <Label>Immunization</Label>
                <SelectField
                  value={profileForm.immunizationStatus}
                  onChange={(v) =>
                    setProfileForm({
                      ...profileForm,
                      immunizationStatus: v as StudentHealthProfile["immunizationStatus"],
                    })
                  }
                  options={[
                    { value: "Complete", label: "Complete" },
                    { value: "Partial", label: "Partial" },
                    { value: "Pending", label: "Pending" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="allergies">Known Allergies (comma separated)</Label>
                <Input
                  id="allergies"
                  placeholder="e.g. Peanuts, Penicillin"
                  value={profileForm.allergiesStr}
                  onChange={(e) => setProfileForm({ ...profileForm, allergiesStr: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cond">Chronic Conditions</Label>
                <Input
                  id="cond"
                  placeholder="e.g. Mild Asthma"
                  value={profileForm.chronicConditions}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, chronicConditions: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ecName">Emergency Contact Name *</Label>
                <Input
                  id="ecName"
                  required
                  value={profileForm.emergencyContactName}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, emergencyContactName: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="ecPhone">Emergency Phone *</Label>
                <Input
                  id="ecPhone"
                  required
                  value={profileForm.emergencyContactPhone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, emergencyContactPhone: e.target.value })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProfileDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Health Profile</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Visit Dialog */}
      <Dialog open={incidentDialogOpen} onOpenChange={setIncidentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Clinic / Sick Bay Visit</DialogTitle>
            <DialogDescription>
              Record student presentation, symptoms observed, and medical care administered.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLogIncident} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Student</Label>
                <SelectField
                  value={incidentForm.studentId}
                  onChange={(v) => setIncidentForm({ ...incidentForm, studentId: v })}
                  options={data.students.map((s) => ({
                    value: s.id,
                    label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="visDate">Date of Visit</Label>
                <Input
                  id="visDate"
                  type="date"
                  value={incidentForm.date}
                  onChange={(e) => setIncidentForm({ ...incidentForm, date: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="symp">Symptoms & Observations *</Label>
              <Input
                id="symp"
                required
                placeholder="e.g. High fever (38.5°C), nausea, abdominal pain"
                value={incidentForm.symptoms}
                onChange={(e) => setIncidentForm({ ...incidentForm, symptoms: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="trt">Treatment Administered *</Label>
              <Input
                id="trt"
                required
                placeholder="e.g. Paracetamol 500mg, rested in clinic, ORS"
                value={incidentForm.treatmentGiven}
                onChange={(e) =>
                  setIncidentForm({ ...incidentForm, treatmentGiven: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="sickBay"
                  checked={incidentForm.admittedToSickBay}
                  onCheckedChange={(c) =>
                    setIncidentForm({ ...incidentForm, admittedToSickBay: Boolean(c) })
                  }
                />
                <Label htmlFor="sickBay" className="text-xs cursor-pointer">
                  Admitted to Sick Bay Bed
                </Label>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="parCont"
                  checked={incidentForm.parentContacted}
                  onCheckedChange={(c) =>
                    setIncidentForm({ ...incidentForm, parentContacted: Boolean(c) })
                  }
                />
                <Label htmlFor="parCont" className="text-xs cursor-pointer">
                  Parent / Guardian contacted
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIncidentDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Record Visit</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
