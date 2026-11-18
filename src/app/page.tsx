"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  Building2,
  ShieldCheck,
  Wrench,
  GraduationCap,
  Sparkles,
  Search,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  ArrowUpRight,
  Bell,
  Cpu,
} from "lucide-react";
import { RoleSwitcherBar } from "@/components/ui/RoleSwitcherBar";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/ui/Badge";

export default function LandingPage() {
  const { complaints, switchRole } = useApp();
  const [searchTicket, setSearchTicket] = useState("");
  const [trackedComplaint, setTrackedComplaint] = useState(complaints[0]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTicket.trim()) return;
    const found = complaints.find(
      (c) =>
        c.ticketNumber.toLowerCase() === searchTicket.trim().toLowerCase() ||
        c.id.toLowerCase() === searchTicket.trim().toLowerCase()
    );
    setTrackedComplaint(found || null as any);
    setHasSearched(true);
  };

  const totalComplaints = complaints.length;
  const resolvedComplaints = complaints.filter((c) => c.status === "resolved" || c.status === "closed").length;
  const inProgressComplaints = complaints.filter((c) => c.status === "in_progress").length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <RoleSwitcherBar />

      {/* Navigation Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight leading-tight block">
                CampusFix
              </span>
              <span className="text-[10px] text-blue-600 font-semibold uppercase tracking-wider block">
                College Maintenance System
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-500/20 transition-all"
            >
              Student Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 lg:pt-20 lg:pb-24 bg-gradient-to-b from-blue-50/60 via-slate-50 to-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 text-blue-800 text-xs font-medium mb-6">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Powered by Google Gemini AI Triage</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              Smarter Campus Maintenance & Real-Time Tracking
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
              Report campus infrastructure issues, electrical faults, plumbing leaks, and broken lab equipment in seconds. Track repair progress with AI-assisted prioritization and automated staff dispatch.
            </p>

            {/* Quick Role Gateway Buttons */}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/student"
                onClick={() => switchRole("student")}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-blue-600/20 transition-all hover:-translate-y-0.5"
              >
                <GraduationCap className="w-4 h-4" />
                <span>Student Portal</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
              <Link
                href="/staff"
                onClick={() => switchRole("staff")}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-xl shadow-sm transition-all hover:-translate-y-0.5"
              >
                <Wrench className="w-4 h-4 text-amber-600" />
                <span>Staff Portal</span>
              </Link>
              <Link
                href="/admin"
                onClick={() => switchRole("admin")}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-all hover:-translate-y-0.5"
              >
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <span>Admin Console</span>
              </Link>
            </div>
          </div>

          {/* Quick Ticket Tracker Tool */}
          <div className="mt-12 max-w-2xl mx-auto bg-white rounded-2xl shadow-xl shadow-blue-900/5 border border-slate-200/80 p-6">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-2">
              <Search className="w-4 h-4 text-blue-600" />
              <span>Track Any Complaint Instantly</span>
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Enter your ticket number (Try: <strong className="text-blue-600 font-mono">CMP-2026-101</strong>, <strong className="text-blue-600 font-mono">CMP-2026-102</strong>)
            </p>

            <form onSubmit={handleTrack} className="flex gap-2">
              <input
                type="text"
                value={searchTicket}
                onChange={(e) => setSearchTicket(e.target.value)}
                placeholder="e.g. CMP-2026-101"
                className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-all shadow-sm"
              >
                Track Status
              </button>
            </form>

            {/* Tracker Result Display */}
            {trackedComplaint ? (
              <div className="mt-5 p-4 bg-slate-50 border border-slate-200/90 rounded-xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                      {trackedComplaint.ticketNumber}
                    </span>
                    <CategoryBadge category={trackedComplaint.category} />
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={trackedComplaint.priority} />
                    <StatusBadge status={trackedComplaint.status} />
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    {trackedComplaint.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {trackedComplaint.description}
                  </p>
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-200">
                  <span>Location: {trackedComplaint.building} ({trackedComplaint.roomNumber})</span>
                  <Link
                    href={`/student/complaints/${trackedComplaint.id}`}
                    className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    View Full Timeline <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ) : hasSearched ? (
              <p className="mt-4 text-xs text-rose-600 text-center font-medium">
                No complaint found with that ticket number. Please check and try again.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* KPI Counters */}
      <section className="py-10 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-3xl font-black text-slate-900">{totalComplaints}</div>
            <p className="text-xs font-medium text-slate-500 mt-1">Total Facility Complaints</p>
          </div>
          <div>
            <div className="text-3xl font-black text-blue-600">{inProgressComplaints}</div>
            <p className="text-xs font-medium text-slate-500 mt-1">Currently In Progress</p>
          </div>
          <div>
            <div className="text-3xl font-black text-emerald-600">{resolvedComplaints}</div>
            <p className="text-xs font-medium text-slate-500 mt-1">Resolved & Closed</p>
          </div>
          <div>
            <div className="text-3xl font-black text-indigo-600">3.4 hrs</div>
            <p className="text-xs font-medium text-slate-500 mt-1">Average Resolution SLA</p>
          </div>
        </div>
      </section>

      {/* Feature Pillar Cards */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Engineered for Academic Excellence
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            A comprehensive solution bridging students, technicians, and campus administrators.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
              <Cpu className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Gemini AI Triage Engine
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Analyzes student reports in real-time, categorizes fault types, scores emergency priority, and suggests actionable repair workflows to technicians.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-5">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Live Progression Timelines
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Complete transparency from the moment an issue is submitted to parts procurement, technician arrival, and final resolution sign-off.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Role-Based Control & APIs
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Distinct dashboards for Students, Maintenance Staff, and Administrators with external REST API keys and automated webhook notifications.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-slate-900 text-slate-400 text-xs py-8 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-white font-bold">
            <Building2 className="w-4 h-4 text-blue-400" />
            <span>CampusFix System</span>
          </div>
          <p>© 2026 College Maintenance Complaint & Tracking System. Built for academic demonstration.</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-white transition-colors">Login</Link>
            <Link href="/register" className="hover:text-white transition-colors">Register</Link>
            <Link href="/admin" className="hover:text-white transition-colors">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

