import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Plus, Search, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { guardianService } from "@/services/studentService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, downloadCsv, SelectField, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Guardian } from "@/types";

export const Route = createFileRoute("/_shell/guardians")({
  head: () => ({ meta: [{ title: "Guardians — GISS Portal" }] }),
  component: GuardiansPage,
});

const blankGuardian = {
  name: "",
  phone: "",
  email: "",
  relationship: "Father" as Guardian["relationship"],
  occupation: "",
  notificationPreference: "Both" as Guardian["notificationPreference"],
  address: "",
};

function GuardiansPage() {
  const { user, hasRole } = useAuth();
  const [q, setQ] = useState("");
  const [pref, setPref] = useState("");
  const [rel, setRel] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Guardian | null>(null);
  const [form, setForm] = useState(blankGuardian);
  const [busy, setBusy] = useState(false);
  const canEdit = hasRole("administrator");

  const { data: guardians, loading, refresh } = useLiveData(() => guardianService.getGuardians());

  const rows = useMemo(() => {
    if (!guardians) return [];
    const term = q.trim().toLowerCase();
    return guardians.filter((g) => {
      const matchQ =
        !term ||
        g.name.toLowerCase().includes(term) ||
        g.phone.toLowerCase().includes(term) ||
        g.email.toLowerCase().includes(term) ||
        g.children.some((c) => c.fullName.toLowerCase().includes(term));
      const matchPref = !pref || g.notificationPreference === pref;
      const matchRel = !rel || g.relationship === rel;
      return matchQ && matchPref && matchRel;
    });
  }, [guardians, q, pref, rel]);

  function openCreate() {
    setForm(blankGuardian);
    setCreating(true);
  }

  function openEdit(g: Guardian) {
    setForm({
      name: g.name,
      phone: g.phone,
      email: g.email,
      relationship: g.relationship,
      occupation: g.occupation || "",
      notificationPreference: g.notificationPreference,
      address: g.address || "",
    });
    setEditing(g);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.phone.trim()) {
      toast.error("Name and Phone are required.");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await guardianService.updateGuardian(editing.id, form);
        auditService.record({
          userId: user?.id || "sys",
          userName: user?.name || "User",
          action: "Guardian Updated",
          entity: "Guardian",
          description: `Updated guardian profile for ${form.name}`,
        });
        toast.success("Guardian updated successfully");
        setEditing(null);
      } else {
        await guardianService.createGuardian(form);
        auditService.record({
          userId: user?.id || "sys",
          userName: user?.name || "User",
          action: "Guardian Created",
          entity: "Guardian",
          description: `Created guardian profile for ${form.name}`,
        });
        toast.success("Guardian added successfully");
        setCreating(false);
      }
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function exportData() {
    const headers = [
      "Name",
      "Relationship",
      "Phone",
      "Email",
      "Children Count",
      "Children Names",
      "Notification Preference",
    ];
    const csvRows = rows.map((g) => [
      g.name,
      g.relationship,
      g.phone,
      g.email,
      g.children.length,
      g.children.map((c) => c.fullName).join("; "),
      g.notificationPreference,
    ]);
    downloadCsv("guardians.csv", toCsv(headers, csvRows));
    toast.success("Exported guardians to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guardians"
        description={`${rows.length} guardian${rows.length === 1 ? "" : "s"} registered.`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={exportData} disabled={!rows.length}>
              <Download className="mr-2 size-4" /> Export CSV
            </Button>
            {canEdit && (
              <Button onClick={openCreate}>
                <Plus className="mr-2 size-4" /> Add Guardian
              </Button>
            )}
          </div>
        }
      />

      <Card className="gap-0 py-0">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search guardian name, phone, email, or child..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <SelectField
            value={rel}
            onChange={setRel}
            allLabel="All relationships"
            options={[
              { value: "Father", label: "Father" },
              { value: "Mother", label: "Mother" },
              { value: "Uncle", label: "Uncle" },
              { value: "Aunt", label: "Aunt" },
              { value: "Guardian", label: "Guardian" },
            ]}
          />
          <SelectField
            value={pref}
            onChange={setPref}
            allLabel="All channels"
            options={[
              { value: "SMS", label: "SMS" },
              { value: "Email", label: "Email" },
              { value: "Both", label: "Both" },
            ]}
          />
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={
              <EmptyState
                title="No guardians found"
                description="Try adjusting your search criteria."
              />
            }
            columns={[
              {
                header: "Guardian",
                cell: (r) => (
                  <div>
                    <p className="font-medium text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.relationship} · {r.occupation || "Self-employed"}
                    </p>
                  </div>
                ),
              },
              {
                header: "Phone",
                cell: (r) => <span className="font-mono text-xs">{r.phone}</span>,
              },
              {
                header: "Email",
                cell: (r) => <span className="text-xs text-muted-foreground">{r.email}</span>,
              },
              {
                header: "Children",
                cell: (r) => (
                  <div className="flex flex-wrap gap-1">
                    {r.children.map((c) => (
                      <Link
                        key={c.id}
                        to="/students/$studentId"
                        params={{ studentId: c.id }}
                        className="inline-flex items-center rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20"
                      >
                        {c.fullName} ({c.sectionName})
                      </Link>
                    ))}
                    {r.children.length === 0 && (
                      <span className="text-xs text-muted-foreground">None</span>
                    )}
                  </div>
                ),
              },
              {
                header: "Preference",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                    {r.notificationPreference}
                  </span>
                ),
              },
              ...(canEdit
                ? [
                    {
                      header: "Actions",
                      cell: (r: (typeof rows)[number]) => (
                        <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                          Edit
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Card>

      <Dialog
        open={creating || !!editing}
        onOpenChange={(o) => (!o ? (setCreating(false), setEditing(null)) : null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Guardian" : "Add Guardian"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="g-name">Full Name</Label>
              <Input
                id="g-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Alhaji Aliyu Bello"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="g-phone">Phone Number</Label>
                <Input
                  id="g-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+234 803 123 4567"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="g-rel">Relationship</Label>
                <SelectField
                  value={form.relationship}
                  onChange={(v) =>
                    setForm({ ...form, relationship: v as Guardian["relationship"] })
                  }
                  options={[
                    { value: "Father", label: "Father" },
                    { value: "Mother", label: "Mother" },
                    { value: "Uncle", label: "Uncle" },
                    { value: "Aunt", label: "Aunt" },
                    { value: "Guardian", label: "Guardian" },
                  ]}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="g-email">Email Address</Label>
              <Input
                id="g-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="guardian@example.com"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="g-occ">Occupation</Label>
                <Input
                  id="g-occ"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  placeholder="e.g. Civil Servant"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="g-pref">Alerts By</Label>
                <SelectField
                  value={form.notificationPreference}
                  onChange={(v) =>
                    setForm({
                      ...form,
                      notificationPreference: v as Guardian["notificationPreference"],
                    })
                  }
                  options={[
                    { value: "SMS", label: "SMS" },
                    { value: "Email", label: "Email" },
                    { value: "Both", label: "Both" },
                  ]}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="g-addr">Residential Address</Label>
              <Input
                id="g-addr"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="e.g. 15 Biu Road, Gombe"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => (setCreating(false), setEditing(null))}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Guardian"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
