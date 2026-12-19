/**
 * Role-based navigation map with module flag support.
 * NOTE: hiding links is a UX affordance only — a real backend must enforce
 * every one of these rules server-side.
 */
import type { ModuleFlags, Role } from "@/types";

export interface NavItem {
  label: string;
  to: string;
  roles: Role[];
  flag?: keyof ModuleFlags;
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
  "accountant",
  "librarian",
];

const STAFF: Role[] = [
  "administrator",
  "principal",
  "exam_officer",
  "teacher",
  "form_master",
  "accountant",
  "librarian",
];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", to: "/dashboard", roles: ALL },
      { label: "Notifications", to: "/notifications", roles: ALL },
      { label: "Calendar", to: "/calendar", roles: ALL, flag: "calendar" },
      { label: "Announcements", to: "/announcements", roles: ALL, flag: "announcements" },
      {
        label: "Communication",
        to: "/messages",
        roles: ["administrator", "principal", "accountant"],
        flag: "messages",
      },
    ],
  },
  {
    label: "Academics",
    items: [
      { label: "Students", to: "/students", roles: STAFF },
      {
        label: "Admissions",
        to: "/admissions",
        roles: ["administrator", "principal"],
        flag: "admissions",
      },
      {
        label: "Promotions",
        to: "/promotion",
        roles: ["administrator", "principal", "exam_officer"],
        flag: "promotion",
      },
      {
        label: "Timetable",
        to: "/timetable",
        roles: STAFF,
        flag: "timetable",
      },
      { label: "Classes", to: "/classes", roles: STAFF },
      { label: "Subjects", to: "/subjects", roles: ["administrator", "exam_officer", "principal"] },
      { label: "Guardians", to: "/guardians", roles: ["administrator", "principal"] },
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
    label: "Examinations & Grading",
    items: [
      {
        label: "Exam Schedules",
        to: "/exams",
        roles: ["administrator", "principal", "exam_officer", "teacher"],
        flag: "exams",
      },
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
    label: "Finance & Accounts",
    items: [
      {
        label: "Finance Dashboard",
        to: "/finance",
        roles: ["administrator", "principal", "accountant"],
        flag: "finance",
      },
      {
        label: "Fee Structures",
        to: "/finance/fees",
        roles: ["administrator", "accountant"],
        flag: "finance",
      },
      {
        label: "Invoices & Billing",
        to: "/finance/invoices",
        roles: ["administrator", "principal", "accountant", "parent"],
        flag: "finance",
      },
      {
        label: "Payment Receipts",
        to: "/finance/payments",
        roles: ["administrator", "accountant"],
        flag: "finance",
      },
    ],
  },
  {
    label: "Operations & Facilities",
    items: [
      {
        label: "Staff Directory",
        to: "/staff",
        roles: ["administrator", "principal", "accountant"],
        flag: "staff",
      },
      {
        label: "Library",
        to: "/library",
        roles: ["administrator", "principal", "librarian", "teacher", "student"],
        flag: "library",
      },
      {
        label: "Inventory & Assets",
        to: "/inventory",
        roles: ["administrator", "principal", "accountant"],
        flag: "inventory",
      },
      {
        label: "Transport",
        to: "/transport",
        roles: ["administrator", "principal", "accountant"],
        flag: "transport",
      },
      {
        label: "Hostel / Boarding",
        to: "/hostel",
        roles: ["administrator", "principal"],
        flag: "hostel",
      },
      {
        label: "Sick Bay / Health",
        to: "/health",
        roles: ["administrator", "principal", "teacher", "form_master"],
        flag: "health",
      },
      {
        label: "Student Discipline",
        to: "/discipline",
        roles: ["administrator", "principal", "teacher", "form_master"],
        flag: "discipline",
      },
    ],
  },
  {
    label: "Reports & Tools",
    items: [
      {
        label: "Reports & Analytics",
        to: "/reports",
        roles: ["administrator", "principal", "exam_officer", "accountant"],
        flag: "reports",
      },
      {
        label: "Bulk Data Import",
        to: "/import",
        roles: ["administrator"],
        flag: "import",
      },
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

export function navForRole(role: Role, flags?: ModuleFlags): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => {
      if (!i.roles.includes(role)) return false;
      if (flags && i.flag && flags[i.flag] === false && role !== "administrator") {
        return false;
      }
      return true;
    }),
  })).filter((g) => g.items.length > 0);
}

export function canAccess(role: Role | undefined, path: string, flags?: ModuleFlags): boolean {
  if (!role) return false;
  const item = NAV_GROUPS.flatMap((g) => g.items).find((i) => {
    if (i.to === path) return true;
    if (path.startsWith(`${i.to}/`)) return true;
    return false;
  });
  if (!item) return true;
  if (!item.roles.includes(role)) return false;
  if (flags && item.flag && flags[item.flag] === false && role !== "administrator") {
    return false;
  }
  return true;
}
