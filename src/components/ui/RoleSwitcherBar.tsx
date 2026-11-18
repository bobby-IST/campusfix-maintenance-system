"use client";

import React from "react";
import { useApp } from "@/context/AppContext";
import { ShieldCheck, Wrench, GraduationCap, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function RoleSwitcherBar() {
  const { currentRole, switchRole, currentUser } = useApp();
  const pathname = usePathname();

  // If on landing page or auth, show simple banner
  const isPublicPage = pathname === "/" || pathname.startsWith("/login") || pathname.startsWith("/register");

  return (
    <div className="bg-slate-900 text-white text-xs px-4 py-2 border-b border-slate-800">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-semibold text-slate-200">
            Demo Control Center:
          </span>
          <span className="text-slate-400 hidden sm:inline">
            Logged in as <strong className="text-white">{currentUser.name}</strong> ({currentUser.department})
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700">
          <span className="text-slate-400 px-2 text-[11px] font-medium hidden md:inline">
            Switch Perspective:
          </span>

          <Link
            href="/student"
            onClick={() => switchRole("student")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              currentRole === "student" && !isPublicPage
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-300 hover:text-white hover:bg-slate-700"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student</span>
          </Link>

          <Link
            href="/staff"
            onClick={() => switchRole("staff")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              currentRole === "staff" && !isPublicPage
                ? "bg-amber-600 text-white shadow-sm"
                : "text-slate-300 hover:text-white hover:bg-slate-700"
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Maintenance Staff</span>
          </Link>

          <Link
            href="/admin"
            onClick={() => switchRole("admin")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              currentRole === "admin" && !isPublicPage
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-300 hover:text-white hover:bg-slate-700"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Administrator</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

