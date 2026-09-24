/**
 * Role-based navigation map.
 * NOTE: hiding links is a UX affordance only — a real backend must enforce
 * every one of these rules server-side.
 */
import type { Role } from "@/types";

export interface NavItem {
  label: string;
  to: string;
  roles: Role[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL: Role[] = [
  "administrator",
  "principal",
  "exam_officer",
  "teacher",
  "form_master",
  "parent",
  "student",
];

const STAFF: Role[] = ["administrator", "principal", "exam_officer", "teacher", "form_master"];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", to: "/dashboard", roles: ALL },
      { label: "Notifications", to: "/notifications", roles: ALL },
    ],
  },
  {
    label: "Academics",
    items: [
      { label: "Students", to: "/students", roles: STAFF },
      { label: "Guardians", to: "/guardians", roles: ["administrator", "principal"] },
      { label: "Classes", to: "/classes", roles: STAFF },
      { label: "Subjects", to: "/subjects", roles: ["administrator", "exam_officer", "principal"] },
      { label: "Teachers", to: "/teachers", roles: ["administrator", "principal"] },
      { label: "Teacher Assignments", to: "/assignments", roles: ["administrator"] },
      { label: "Sessions & Terms", to: "/sessions", roles: ["administrator"] },
    ],
  },
  {
    label: "Attendance",
    items: [
      {
        label: "Daily Attendance",
        to: "/attendance",
        roles: ["administrator", "teacher", "form_master"],
      },
      {
        label: "Period Attendance",
        to: "/attendance/period",
        roles: ["administrator", "teacher", "form_master"],
      },
      { label: "Attendance History", to: "/attendance/history", roles: STAFF },
      {
        label: "Attendance Reports",
        to: "/attendance/reports",
        roles: ["administrator", "principal", "form_master"],
      },
    ],
  },
  {
    label: "Assessment",
    items: [
      { label: "Assessment Schemes", to: "/assessments", roles: ["administrator", "exam_officer"] },
      { label: "Score Entry", to: "/scores", roles: ["administrator", "teacher", "form_master"] },
      {
        label: "Score Review",
        to: "/score-review",
        roles: ["administrator", "exam_officer", "principal"],
      },
      {
        label: "Results",
        to: "/results",
        roles: ["administrator", "principal", "exam_officer", "form_master"],
      },
      { label: "Report Cards", to: "/report-cards", roles: [...STAFF, "parent", "student"] },
    ],
  },
  {
    label: "My Portal",
    items: [
      { label: "My Children", to: "/my-children", roles: ["parent"] },
      { label: "My Attendance", to: "/my-attendance", roles: ["student"] },
      { label: "My Results", to: "/my-results", roles: ["student"] },
    ],
  },
  {
    label: "Management",
    items: [
      { label: "Users", to: "/users", roles: ["administrator"] },
      { label: "Roles & Permissions", to: "/roles", roles: ["administrator"] },
      { label: "School Settings", to: "/settings", roles: ["administrator"] },
      { label: "Audit Logs", to: "/audit-logs", roles: ["administrator", "principal"] },
      { label: "My Profile", to: "/profile", roles: ALL },
    ],
  },
];

export function navForRole(role: Role): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(role)),
  })).filter((g) => g.items.length > 0);
}

export function canAccess(role: Role | undefined, path: string): boolean {
  if (!role) return false;
  const item = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.to === path);
  return item ? item.roles.includes(role) : true;
}
