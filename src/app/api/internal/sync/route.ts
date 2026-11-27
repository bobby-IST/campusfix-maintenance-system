import { NextRequest, NextResponse } from "next/server";
import { getApiComplaints, updateApiComplaints } from "@/lib/api-store";
import { dispatchWebhookEvent, WebhookEventType } from "@/lib/webhooks";
import { Complaint } from "@/types";

/**
 * POST /api/internal/sync
 * Synchronizes frontend UI state mutations with the server store and fires real webhooks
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

    const existsIdx = currentStore.findIndex((c) => c.id === complaint.id);
    if (existsIdx >= 0) {
      currentStore[existsIdx] = complaint;
      updateApiComplaints([...currentStore]);
    } else {
      updateApiComplaints([complaint, ...currentStore]);
    }

    // Dispatch corresponding lifecycle webhook(s)
    const eventsToFire: WebhookEventType[] = [];
    if (action === "create") {
      eventsToFire.push("complaint.submitted");
    } else if (action === "assign") {
      eventsToFire.push("complaint.assigned");
    } else if (action === "status_update") {
      eventsToFire.push("complaint.status_updated");
      if (complaint.status === "resolved") {
        eventsToFire.push("complaint.resolved");
      }
    }

    const logs = [];
    for (const ev of eventsToFire) {
      const dispatched = await dispatchWebhookEvent(ev, complaint);
      logs.push(...dispatched);
    }

    return NextResponse.json({
      synced: true,
      ticketNumber: complaint.ticketNumber,
      webhooksDispatched: logs.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal sync error" },
      { status: 500 }
    );
  }
}

