import { createFileRoute } from "@tanstack/react-router";
import { Check, Shield, X } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABELS, type Role } from "@/types";

export const Route = createFileRoute("/_shell/roles")({
  head: () => ({ meta: [{ title: "Roles & Permissions — GISS Portal" }] }),
  component: RolesPage,
});

interface PermissionModule {
  module: string;
  description: string;
  permissions: {
    name: string;
    allowed: Role[];
  }[];
}

const PERMISSIONS: PermissionModule[] = [
  {
    module: "Student Management",
    description: "Enrollment, demographic records, archiving, and class assignments",
    permissions: [
      {
        name: "View student directory",
        allowed: ["administrator", "principal", "exam_officer", "teacher", "form_master"],
      },
      { name: "Add / Edit student profiles", allowed: ["administrator"] },
      { name: "Withdraw / Archive student", allowed: ["administrator"] },
      { name: "View linked child profile only", allowed: ["parent"] },
      { name: "View own profile only", allowed: ["student"] },
    ],
  },
  {
    module: "Attendance",
    description: "Daily morning roll-call and period subject attendance",
    permissions: [
      {
        name: "Mark daily attendance (assigned classes)",
        allowed: ["administrator", "teacher", "form_master"],
      },
      {
        name: "Mark period attendance (assigned subjects)",
        allowed: ["administrator", "teacher", "form_master"],
      },
      {
        name: "View school-wide attendance reports",
        allowed: ["administrator", "principal", "form_master"],
      },
      { name: "View child / personal attendance", allowed: ["parent", "student"] },
    ],
  },
  {
    module: "Score Entry & Review",
    description: "Spreadsheet continuous assessments and terminal examination marks",
    permissions: [
      {
        name: "Enter scores (assigned subjects)",
        allowed: ["administrator", "teacher", "form_master"],
      },
      {
        name: "Submit score sheet for verification",
        allowed: ["administrator", "teacher", "form_master"],
      },
      {
        name: "Verify / Reject score submissions",
        allowed: ["administrator", "exam_officer", "principal"],
      },
    ],
  },
  {
    module: "Results Processing & Publication",
    description: "Calculating positions, approving, publishing, and locking terminal results",
    permissions: [
      { name: "Trigger terminal result calculations", allowed: ["administrator", "exam_officer"] },
      { name: "Approve class examination results", allowed: ["administrator", "principal"] },
      {
        name: "Publish results to Parent/Student portals",
        allowed: ["administrator", "principal"],
      },
      { name: "Lock results against modification", allowed: ["administrator", "principal"] },
      {
        name: "Reopen locked results (audited)",
        allowed: ["administrator", "principal", "exam_officer"],
      },
    ],
  },
  {
    module: "Report Cards",
    description: "Terminal continuous assessment and examination report card generation",
    permissions: [
      { name: "Generate batch report cards", allowed: ["administrator", "exam_officer"] },
      {
        name: "Print official report cards",
        allowed: [
          "administrator",
          "principal",
          "exam_officer",
          "teacher",
          "form_master",
          "parent",
          "student",
        ],
      },
    ],
  },
  {
    module: "Administration & Security",
    description: "User provisioning, system configuration, audit tracking",
    permissions: [
      { name: "Manage user accounts & logins", allowed: ["administrator"] },
      { name: "Configure school settings & grading", allowed: ["administrator"] },
      { name: "View system audit logs", allowed: ["administrator", "principal"] },
    ],
  },
];

const ROLES_ORDER: Role[] = [
  "administrator",
  "principal",
  "exam_officer",
  "teacher",
  "form_master",
  "parent",
  "student",
];

function RolesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Access control matrix showing permission boundaries enforced across all modules."
      />

      <div className="space-y-6">
        {PERMISSIONS.map((group) => (
          <Card key={group.module} className="gap-0 py-0 overflow-hidden">
            <CardHeader className="border-b px-4 py-3 bg-muted/20">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="size-4 text-primary" /> {group.module}
              </CardTitle>
              <p className="text-xs text-muted-foreground">{group.description}</p>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground uppercase">
                    <th className="px-4 py-2.5 w-1/3">Permission</th>
                    {ROLES_ORDER.map((r) => (
                      <th key={r} className="px-2 py-2.5 text-center font-medium">
                        {ROLE_LABELS[r]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {group.permissions.map((p) => (
                    <tr key={p.name} className="hover:bg-muted/10">
                      <td className="px-4 py-2 font-medium text-foreground">{p.name}</td>
                      {ROLES_ORDER.map((r) => {
                        const hasPerm = p.allowed.includes(r);
                        return (
                          <td key={r} className="px-2 py-2 text-center">
                            {hasPerm ? (
                              <span className="inline-grid size-5 place-items-center rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mx-auto">
                                <Check className="size-3.5" />
                              </span>
                            ) : (
                              <span className="inline-grid size-5 place-items-center text-muted-foreground/30 mx-auto">
                                <X className="size-3.5" />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
