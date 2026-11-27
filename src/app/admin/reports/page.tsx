"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatsCard } from "@/components/ui/StatsCard";
import { CategoryBadge, StatusBadge, PriorityBadge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils";
import {
  BarChart3,
  Download,
  Calendar,
  Filter,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building2,
  FileSpreadsheet,
  Layers,
  Sparkles,
  Printer,
} from "lucide-react";

export default function ReportsAndAnalyticsPage() {
  const { complaints, users } = useApp();

  const [dateRange, setDateRange] = useState("all");
  const [selectedBuilding, setSelectedBuilding] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Reference anchor timestamp based on most recent complaint so demo data filters accurately
  const latestTimestamp = complaints.reduce((max, c) => {
    const t = new Date(c.createdAt).getTime();
    return t > max ? t : max;
  }, 0);

  const filteredComplaints = complaints.filter((c) => {
    if (selectedBuilding !== "all" && c.building !== selectedBuilding) {
      return false;
    }
    if (selectedStatus !== "all" && c.status !== selectedStatus) {
      return false;
    }
    if (dateRange !== "all" && latestTimestamp > 0) {
      const created = new Date(c.createdAt).getTime();
      const diffDays = (latestTimestamp - created) / (1000 * 60 * 60 * 24);
      if (dateRange === "last_2_days" && diffDays > 2) return false;
      if (dateRange === "last_7_days" && diffDays > 7) return false;
      if (dateRange === "last_30_days" && diffDays > 30) return false;
    }
    return true;
  });

  const total = filteredComplaints.length;
  const resolved = filteredComplaints.filter(
    (c) => c.status === "resolved" || c.status === "closed"
  ).length;
  const pending = filteredComplaints.filter((c) => c.status === "pending").length;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  // Breakdown by Building
  const buildings = [
    "Dr. APJ Abdul Kalam Block",
    "Sir CV Raman Tech Center",
    "Academic Core Complex",
    "Central Knowledge Hub (Library)",
    "Student Activity Center",
  ];

  const buildingStats = buildings.map((b) => {
    const bComplaints = complaints.filter((c) => c.building === b);
    return {
      name: b,
      count: bComplaints.length,
      resolved: bComplaints.filter((c) => c.status === "resolved" || c.status === "closed").length,
    };
  });

  // Technician performance
  const staffMembers = users.filter((u) => u.role === "staff");
  const staffStats = staffMembers.map((staff) => {
    const assigned = complaints.filter((c) => c.assignedTo?.id === staff.id);
    const closed = assigned.filter((c) => c.status === "resolved" || c.status === "closed");
    return {
      staff,
      assignedCount: assigned.length,
      closedCount: closed.length,
      efficiency: assigned.length > 0 ? Math.round((closed.length / assigned.length) * 100) : 100,
    };
  });

  // Client-side CSV generator and trigger download
  const handleExportCSV = () => {
    const headers = [
      "Ticket Number",
      "Title",
      "Category",
      "Priority",
      "Status",
      "Building",
      "Room",
      "Reported By",
      "Department",
      "Assigned Technician",
      "Created Date",
    ];

    const rows = filteredComplaints.map((c) => [
      `"${c.ticketNumber}"`,
      `"${c.title.replace(/"/g, '""')}"`,
      `"${c.category}"`,
      `"${c.priority}"`,
      `"${c.status}"`,
      `"${c.building}"`,
      `"${c.roomNumber}"`,
      `"${c.studentName}"`,
      `"${c.department}"`,
      `"${c.assignedTo?.name || "Unassigned"}"`,
      `"${c.createdAt}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `campus_maintenance_report_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Reports & Operational Analytics
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Comprehensive SLA compliance, building fault distributions, and technician metrics
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs rounded-xl shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print Report</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV Audit Report</span>
            </button>
          </div>
        </div>

        {downloadSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>CSV audit report downloaded successfully to your computer!</span>
          </div>
        )}

        {/* Filter Controls */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 font-medium mr-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Report Parameters:</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Period:</span>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Academic Year</option>
              <option value="last_30_days">Past 30 Days</option>
              <option value="last_7_days">Past 7 Days</option>
              <option value="last_2_days">Last 48 Hours</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Building Filter:</span>
            <select
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">All Campus Facilities</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Top 4 KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Total Report Tickets"
            value={total}
            subtitle="In selected scope"
            icon={BarChart3}
            colorScheme="blue"
          />
          <StatsCard
            title="Resolution SLA Rate"
            value={`${resolutionRate}%`}
            subtitle="Campus benchmark: 85%"
            icon={TrendingUp}
            colorScheme="emerald"
          />
          <StatsCard
            title="Average MTTR"
            value="3.4 hrs"
            subtitle="Mean time to resolution"
            icon={Clock}
            colorScheme="purple"
          />
          <StatsCard
            title="Pending Escalations"
            value={pending}
            subtitle="Awaiting action"
            icon={AlertTriangle}
            colorScheme="amber"
          />
        </div>

        {/* Breakdown by Campus Facility */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <span>Facility Infrastructure Fault Density</span>
              </h3>
              <span className="text-xs text-slate-400">Campus Distribution</span>
            </div>

            <div className="space-y-3">
              {buildingStats.map((item) => {
                const percent = total > 0 ? Math.round((item.count / total) * 100) : 0;
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-slate-800">
                      <span className="truncate max-w-[260px]">{item.name}</span>
                      <span className="text-slate-500 font-medium">
                        {item.count} tickets ({item.resolved} resolved)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${Math.max(percent, 5)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Technician Efficiency Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Technician Work Order Turnaround</span>
              </h3>
              <span className="text-xs text-slate-400">Field Efficiency</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-3">Technician</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Assigned</th>
                    <th className="py-2 px-3">Resolved</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {staffStats.map((item) => (
                    <tr key={item.staff.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {item.staff.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {item.staff.department}
                      </td>
                      <td className="py-2.5 px-3">{item.assignedCount}</td>
                      <td className="py-2.5 px-3 text-emerald-600 font-bold">
                        {item.closedCount}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="font-mono font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px]">
                          {item.efficiency}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

