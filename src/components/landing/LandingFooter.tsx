import { GraduationCap, ShieldCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function LandingFooter() {
  return (
    <footer className="bg-[#07162f] py-12 lg:py-16 text-xs text-blue-100/70">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 lg:gap-12 pb-12 border-b border-border/50">
          {/* Brand Col */}
          <div className="col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl border border-amber-300/30 bg-white/5 text-amber-300">
                <GraduationCap className="size-5" />
              </span>
              <span className="font-semibold tracking-tight text-white text-lg">SchoolBloom</span>
            </div>
            <p className="max-w-sm text-xs text-muted-foreground leading-relaxed">
              Cloud-native School Management Suite engineered for African secondary schools,
              technical academies, and multi-campus institutions.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-amber-300">
              <ShieldCheck className="size-4" />
              <span>Multi-School Row-Level Security Enabled</span>
            </div>
          </div>

          {/* Academic Modules */}
          <div className="space-y-3">
            <p className="font-semibold text-white text-xs uppercase tracking-wider">
              Academic Core
            </p>
            <ul className="space-y-2">
              <li>
                <span className="hover:text-foreground cursor-pointer">Daily Attendance</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Continuous Assessments</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Terminal Examinations</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Report Cards & Ranking</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Timetable & Schedule</span>
              </li>
            </ul>
          </div>

          {/* Portals */}
          <div className="space-y-3">
            <p className="font-semibold text-white text-xs uppercase tracking-wider">
              Portals & Roles
            </p>
            <ul className="space-y-2">
              <li>
                <span className="hover:text-foreground cursor-pointer">Administrator Portal</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Principal & Dean Desk</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Exam Officer Console</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Teacher Mobile Sheet</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">
                  Parent & Student Access
                </span>
              </li>
            </ul>
          </div>

          {/* Operations & Administration */}
          <div className="space-y-3">
            <p className="font-semibold text-white text-xs uppercase tracking-wider">
              Campus Operations
            </p>
            <ul className="space-y-2">
              <li>
                <span className="hover:text-foreground cursor-pointer">
                  Fee Invoicing & Payments
                </span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Library Circulation</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">Hostel Accommodations</span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">
                  Fleet & Transport Routes
                </span>
              </li>
              <li>
                <span className="hover:text-foreground cursor-pointer">
                  Audit & Compliance Logs
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <p>&copy; {new Date().getFullYear()} SchoolBloom Suite. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:underline">
              Portal Sign In
            </Link>
            <Link to="/forgot-password" className="hover:underline">
              Password Recovery
            </Link>
            <span className="text-emerald-600 font-medium">Session 2026/2027</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
