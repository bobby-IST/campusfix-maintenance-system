"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/ui/Badge";
import { ComplaintTimeline } from "@/components/complaints/ComplaintTimeline";
import { ComplaintStatus } from "@/types";
import { formatDate } from "@/lib/utils";
import {
  ArrowLeft,
  MapPin,
  Clock,
  UserCheck,
  Building2,
  Sparkles,
  Wrench,
  Shield,
  Phone,
  Mail,
  CheckCircle2,
  AlertTriangle,
  ImageIcon,
  Send,
} from "lucide-react";

export default function ComplaintDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { complaints, currentRole, updateComplaintStatus, updatePriority, currentUser } = useApp();

  const complaintId = params.id as string;
  const complaint = complaints.find(
    (c) => c.id === complaintId || c.ticketNumber === complaintId
  );

  // Status transition form state
  const [newStatus, setNewStatus] = useState<ComplaintStatus>(
    complaint?.status || "in_progress"
  );
  const [remarks, setRemarks] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);

  if (!complaint) {
    return (
      <DashboardLayout>
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-800">Complaint Not Found</h2>
          <p className="text-xs text-slate-500 mt-1">
            The requested ticket does not exist or may have been removed.
          </p>
          <Link
            href="/student"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white font-semibold text-xs rounded-xl shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const handleStatusUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarks.trim()) {
      alert("Please provide a remark or diagnostic note explaining this update.");
      return;
    }

    setIsUpdating(true);
    setTimeout(() => {
      updateComplaintStatus(complaint.id, newStatus, remarks);
      setIsUpdating(false);
      setUpdateSuccess(true);
      setRemarks("");
      setTimeout(() => setUpdateSuccess(false), 3000);
    }, 400);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Back Link & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Created:</span>
            <span className="text-xs font-medium text-slate-700">
              {formatDate(complaint.createdAt)}
            </span>
          </div>
        </div>

        {/* Ticket Header Banner */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg border border-blue-200">
                {complaint.ticketNumber}
              </span>
              <CategoryBadge category={complaint.category} />
            </div>

            <div className="flex items-center gap-2">
              <PriorityBadge priority={complaint.priority} />
              <StatusBadge status={complaint.status} />
            </div>
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">{complaint.title}</h1>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed font-normal whitespace-pre-wrap">
              {complaint.description}
            </p>
          </div>

          {/* Location & Reported By bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                Location
              </span>
              <p className="font-bold text-slate-800">{complaint.building}</p>
              <p className="text-[11px] text-slate-500">
                {complaint.block}, {complaint.floor} • {complaint.roomNumber}
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                Reported By
              </span>
              <p className="font-bold text-slate-800">{complaint.studentName}</p>
              <p className="text-[11px] text-slate-500">{complaint.department}</p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                Assigned Technician
              </span>
              <p className="font-bold text-slate-800">
                {complaint.assignedTo?.name || "Pending Assignment"}
              </p>
              <p className="text-[11px] text-slate-500">
                {complaint.assignedTo?.department || "Campus Maintenance Pool"}
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-0.5">
                Last Activity
              </span>
              <p className="font-bold text-slate-800">
                {formatDate(complaint.updatedAt).split(",")[0]}
              </p>
              <p className="text-[11px] text-slate-500">
                {formatDate(complaint.updatedAt).split(",")[1]}
              </p>
            </div>
          </div>
        </div>

        {/* Gemini AI Triage Card */}
        {complaint.aiAnalysis && (
          <div className="bg-gradient-to-br from-indigo-50/80 via-blue-50/50 to-white rounded-2xl p-5 border border-indigo-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <span>Google Gemini AI Triage Analysis</span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded font-semibold">
                      Verified
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Confidence: {(complaint.aiAnalysis.confidence * 100).toFixed(0)}%
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-xs">
                <span className="text-slate-500 font-medium">Predicted Priority:</span>
                <span className="font-bold uppercase text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 text-[11px]">
                  {complaint.aiAnalysis.suggestedPriority}
                </span>
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-indigo-100 space-y-2 text-xs">
              <p className="text-slate-700">
                <strong className="text-slate-900">Executive Summary:</strong>{" "}
                {complaint.aiAnalysis.summary}
              </p>
              <p className="text-slate-700">
                <strong className="text-slate-900">Risk Assessment:</strong>{" "}
                {complaint.aiAnalysis.urgencyReason}
              </p>
              <div>
                <strong className="text-slate-900 block mb-1">
                  AI Recommended Action Workflow:
                </strong>
                <ol className="list-decimal list-inside space-y-1 text-slate-600">
                  {complaint.aiAnalysis.recommendedActions.map((action, i) => (
                    <li key={i}>{action}</li>
                  ))}
                </ol>
              </div>

              {(currentRole === "staff" || currentRole === "admin") && (
                <div className="pt-2 border-t border-indigo-100 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] text-indigo-900 font-medium">
                    Review Status: AI suggestions are advisory and can be adopted or edited.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      updatePriority(complaint.id, complaint.aiAnalysis!.suggestedPriority);
                      alert(`Priority updated to AI suggestion: ${complaint.aiAnalysis!.suggestedPriority.toUpperCase()}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept AI Assessment</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Complaint Evidence Photos */}
        {complaint.imageUrls && complaint.imageUrls.length > 0 && (
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-600" />
              <span>Photographic Evidence</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {complaint.imageUrls.map((url, i) => (
                <div
                  key={i}
                  className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-h-60"
                >
                  <img
                    src={url}
                    alt={`Evidence ${i + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Complaint Tracking Timeline */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Complaint Resolution Timeline
              </h3>
              <p className="text-xs text-slate-500">
                Audit trail of status transitions, arrival notes, and diagnostic remarks
              </p>
            </div>
            <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg font-medium">
              {complaint.updates.length} Updates Recorded
            </span>
          </div>

          <ComplaintTimeline updates={complaint.updates} />
        </div>

        {/* Interactive Update Box (Available for Staff & Admin) */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold">
                  Technician & Administrator Action Panel
                </h3>
                <p className="text-xs text-slate-400">
                  Update task status, log diagnostic findings, or mark ticket as resolved
                </p>
              </div>
            </div>

            <span className="text-[11px] bg-slate-800 text-slate-300 px-2.5 py-1 rounded border border-slate-700 capitalize">
              Role: {currentRole}
            </span>
          </div>

          {updateSuccess && (
            <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Status successfully updated and recorded to the live audit log!</span>
            </div>
          )}

          <form onSubmit={handleStatusUpdate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Change Status To:
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="pending">Pending Review</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Updating As:
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${currentUser.name} (${currentUser.role})`}
                  className="w-full px-3 py-2 bg-slate-800/60 border border-slate-700/80 rounded-xl text-xs text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Diagnostic Remark / Resolution Note *
              </label>
              <textarea
                required
                rows={2}
                placeholder="e.g. Arrived on site with replacement capacitor. Tested circuit under 20A load, verified safe..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isUpdating}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                <span>{isUpdating ? "Saving Update..." : "Post Progress Update"}</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

