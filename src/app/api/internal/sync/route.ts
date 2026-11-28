import { NextRequest, NextResponse } from "next/server";
import { getApiComplaints, updateApiComplaints } from "@/lib/api-store";
import {
  dbAssignComplaintStaff,
  dbCreateComplaint,
  dbGetComplaintById,
  dbUpdateComplaintStatus,
} from "@/lib/db-service";
import { dispatchWebhookEvent, WebhookEventType } from "@/lib/webhooks";
import { Complaint } from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/internal/sync
 * Synchronizes frontend UI state mutations with Supabase PostgreSQL (if not already persisted)
 * and fires real webhooks.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, complaint, complaints } = body as {
      action: "create" | "assign" | "status_update" | "priority_update" | "sync_all";
      complaint?: Complaint;
      complaints?: Complaint[];
    };

    const currentStore = getApiComplaints();

    if (action === "sync_all" && Array.isArray(complaints)) {
      updateApiComplaints(complaints);
      return NextResponse.json({ synced: true, count: complaints.length });
    }

    if (!complaint) {
      return NextResponse.json({ error: "Missing complaint payload" }, { status: 400 });
    }

    let syncedComplaint: Complaint = complaint;
    const isUuid = UUID_REGEX.test(complaint.id);

    if (action === "create") {
      const existing = isUuid ? await dbGetComplaintById(complaint.id) : null;
      if (!existing) {
        syncedComplaint = await dbCreateComplaint(
          {
            title: complaint.title,
            description: complaint.description,
            category: complaint.category,
            priority: complaint.priority,
            building: complaint.building,
            block: complaint.block,
            floor: complaint.floor,
            roomNumber: complaint.roomNumber,
            imageUrls: complaint.imageUrls,
            studentId: complaint.studentId,
            studentName: complaint.studentName,
            studentEmail: complaint.studentEmail,
            studentPhone: complaint.studentPhone,
            department: complaint.department,
          },
          "CampusFix Portal UI"
        );
      }
    } else if (action === "assign" && complaint.assignedTo) {
      const existing = await dbGetComplaintById(complaint.id);
      if (existing && UUID_REGEX.test(existing.id) && existing.assignedTo?.id !== complaint.assignedTo.id) {
        const updated = await dbAssignComplaintStaff(
          existing.id,
          {
            staffId: complaint.assignedTo.id,
            staffName: complaint.assignedTo.name,
            staffEmail: complaint.assignedTo.email,
            staffPhone: complaint.assignedTo.phone,
            staffDepartment: complaint.assignedTo.department,
          },
          "CampusFix Portal UI"
        );
        if (updated) syncedComplaint = updated;
      }
    } else if (action === "status_update") {
      const existing = await dbGetComplaintById(complaint.id);
      if (existing && UUID_REGEX.test(existing.id) && existing.status !== complaint.status) {
        const latestRemark = complaint.updates?.[0]?.remarks;
        const updated = await dbUpdateComplaintStatus(
          existing.id,
          complaint.status,
          latestRemark,
          "CampusFix Portal UI"
        );
        if (updated) syncedComplaint = updated;
      }
    }

    const existsIdx = currentStore.findIndex((c) => c.id === syncedComplaint.id);
    if (existsIdx >= 0) {
      currentStore[existsIdx] = syncedComplaint;
      updateApiComplaints([...currentStore]);
    } else {
      updateApiComplaints([syncedComplaint, ...currentStore]);
    }

    // Dispatch corresponding lifecycle webhook(s)
    const eventsToFire: WebhookEventType[] = [];
    if (action === "create") {
      eventsToFire.push("complaint.submitted");
    } else if (action === "assign") {
      eventsToFire.push("complaint.assigned");
    } else if (action === "status_update") {
      eventsToFire.push("complaint.status_updated");
      if (syncedComplaint.status === "resolved") {
        eventsToFire.push("complaint.resolved");
      }
    }

    const logs = [];
    for (const ev of eventsToFire) {
      const dispatched = await dispatchWebhookEvent(ev, syncedComplaint);
      logs.push(...dispatched);
    }

    return NextResponse.json({
      synced: true,
      ticketNumber: syncedComplaint.ticketNumber,
      webhooksDispatched: logs.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal sync error" },
      { status: 500 }
    );
  }
}

