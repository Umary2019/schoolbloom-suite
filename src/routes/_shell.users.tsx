import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Search, Shield, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { userService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField } from "@/components/app/kit";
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
import { ROLE_LABELS, type Role, type User } from "@/types";

export const Route = createFileRoute("/_shell/users")({
  head: () => ({ meta: [{ title: "User Management — GISS Portal" }] }),
  component: UsersPage,
});

const blankUser = {
  name: "",
  email: "",
  serviceNumber: "",
  password: "",
  role: "teacher" as Role,
  phone: "",
  status: "active" as User["status"],
};

function UsersPage() {
  const { user: currentUser } = useAuth();
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState(blankUser);
  const [busy, setBusy] = useState(false);

  const { data: users, loading, refresh } = useLiveData(() => userService.getUsers());

  const rows = (users ?? []).filter((u) => {
    const term = q.trim().toLowerCase();
    const matchQ =
      !term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term);
    const matchRole = !roleFilter || u.role === roleFilter;
    return matchQ && matchRole;
  });

  function openCreate() {
    setForm(blankUser);
    setCreating(true);
  }

  function openEdit(u: User) {
    setForm({
      name: u.name,
      email: u.email,
      serviceNumber: u.serviceNumber || "",
      password: "",
      role: u.role,
      phone: u.phone || "",
      status: u.status,
    });
    setEditing(u);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }

    if (!editing && (!form.serviceNumber.trim() || !form.password.trim())) {
      toast.error("New users must include a service number and password.");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await userService.updateUser(editing.id, form);
        auditService.record({
          userId: currentUser!.id,
          userName: currentUser!.name,
          action: "User Updated",
          entity: "User",
          description: `Updated profile for ${form.name} (${form.email})`,
        });
        toast.success("User updated successfully");
        setEditing(null);
      } else {
        await userService.createUser({
          ...form,
          serviceNumber: form.serviceNumber.trim(),
          password: form.password,
        });
        auditService.record({
          userId: currentUser!.id,
          userName: currentUser!.name,
          action: "User Created",
          entity: "User",
          description: `Created new user account for ${form.name} (${form.email})`,
        });
        toast.success("User created successfully");
        setCreating(false);
      }
      refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save user.";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(u: User) {
    const nextStatus = u.status === "active" ? "suspended" : "active";
    await userService.updateUser(u.id, { status: nextStatus });
    auditService.record({
      userId: currentUser!.id,
      userName: currentUser!.name,
      action: nextStatus === "active" ? "User Activated" : "User Suspended",
      entity: "User",
      description: `${nextStatus === "active" ? "Activated" : "Suspended"} account for ${u.name}`,
    });
    toast.success(`Account for ${u.name} is now ${nextStatus}`);
    refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage portal authentication accounts, assign staff roles, and activate logins."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" /> Add User
          </Button>
        }
      />

      <Card className="gap-0 py-0">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search user by name or email..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <SelectField
            value={roleFilter}
            onChange={setRoleFilter}
            allLabel="All roles"
            options={(Object.keys(ROLE_LABELS) as Role[]).map((r) => ({
              value: r,
              label: ROLE_LABELS[r],
            }))}
          />
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={<EmptyState title="No users found" />}
            columns={[
              {
                header: "User",
                cell: (r) => (
                  <div>
                    <p className="font-semibold text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.email}</p>
                  </div>
                ),
              },
              {
                header: "Role",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold">
                    {ROLE_LABELS[r.role]}
                  </span>
                ),
              },
              {
                header: "Phone",
                cell: (r) => <span className="font-mono text-xs">{r.phone || "—"}</span>,
              },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              {
                header: "Actions",
                cell: (r) => (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                      Edit
                    </Button>
                    {r.id !== currentUser?.id && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={
                          r.status === "active"
                            ? "text-destructive hover:bg-destructive/10"
                            : "text-emerald-600 hover:bg-emerald-50"
                        }
                        onClick={() => toggleStatus(r)}
                      >
                        {r.status === "active" ? "Suspend" : "Activate"}
                      </Button>
                    )}
                  </div>
                ),
              },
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
            <DialogTitle>{editing ? "Edit User Account" : "Create User Account"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="u-name">Full Name</Label>
              <Input
                id="u-name"
                placeholder="e.g. Mal. Abdullahi Sani"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="u-email">Email Address</Label>
              <Input
                id="u-email"
                type="email"
                placeholder="name@school.edu.ng"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="u-service-number">Service Number</Label>
              <Input
                id="u-service-number"
                placeholder="GISS/STAFF/001"
                value={form.serviceNumber}
                onChange={(e) => setForm({ ...form, serviceNumber: e.target.value })}
              />
            </div>
            {!editing ? (
              <div className="grid gap-1.5">
                <Label htmlFor="u-password">Password</Label>
                <Input
                  id="u-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Create a secure password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Role</Label>
                <SelectField
                  value={form.role}
                  onChange={(v) => setForm({ ...form, role: v as Role })}
                  options={(Object.keys(ROLE_LABELS) as Role[]).map((r) => ({
                    value: r,
                    label: ROLE_LABELS[r],
                  }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="u-phone">Phone</Label>
                <Input
                  id="u-phone"
                  placeholder="+234..."
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Account Status</Label>
              <SelectField
                value={form.status}
                onChange={(v) => setForm({ ...form, status: v as User["status"] })}
                options={[
                  { value: "active", label: "Active" },
                  { value: "suspended", label: "Suspended" },
                ]}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => (setCreating(false), setEditing(null))}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
