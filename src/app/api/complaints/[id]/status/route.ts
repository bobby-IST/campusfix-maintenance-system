import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, apiErrorResponse } from "@/lib/api-auth";
import { getApiComplaints, updateApiComplaints } from "@/lib/api-store";
import { ComplaintStatus, ComplaintUpdate } from "@/types";
import { dispatchWebhookEvent } from "@/lib/webhooks";

const validStatuses: ComplaintStatus[] = [
  "pending",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
];

/**
 * PATCH /api/complaints/[id]/status
 * Updates the status of a complaint and appends an audit update
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const { id } = params;
  const body = await req.json().catch(() => null);

  if (!body || !body.status) {
    return apiErrorResponse(
      "Field 'status' is required. Allowed values: pending, assigned, in_progress, resolved, closed.",
      400
    );
  }

  const targetStatus = body.status.toLowerCase().trim() as ComplaintStatus;
  if (!validStatuses.includes(targetStatus)) {
    return apiErrorResponse(
      `Invalid status '${body.status}'. Must be one of: ${validStatuses.join(", ")}`,
      400
    );
  }

  const complaints = getApiComplaints();
  const index = complaints.findIndex(
    (c) =>
      c.id.toLowerCase() === id.toLowerCase() ||
      c.ticketNumber.toLowerCase() === id.toLowerCase()
  );

  if (index === -1) {
    return apiErrorResponse(
      `Complaint with ID or Ticket Number '${id}' was not found.`,
      404
    );
  }

  const current = complaints[index];
  const previousStatus = current.status;
  const timestamp = new Date().toISOString();

  const newUpdate: ComplaintUpdate = {
    id: `upd-${Date.now()}`,
    complaintId: current.id,
    userId: "api-client",
    userName: auth.keyInfo?.name || "API External Client",
    userRole: "admin",
    previousStatus,
    newStatus: targetStatus,
    remarks: body.remarks?.trim() || `Status updated to ${targetStatus} via REST API.`,
    createdAt: timestamp,
  };

  const updatedComplaint = {
    ...current,
    status: targetStatus,
    updatedAt: timestamp,
    resolvedAt: targetStatus === "resolved" ? timestamp : current.resolvedAt,
    updates: [newUpdate, ...current.updates],
  };

  complaints[index] = updatedComplaint;
  updateApiComplaints([...complaints]);

  // Dispatch Webhooks
  dispatchWebhookEvent("complaint.status_updated", updatedComplaint).catch(console.error);

  if (targetStatus === "resolved") {
    dispatchWebhookEvent("complaint.resolved", updatedComplaint).catch(console.error);
  }

  return NextResponse.json({
    message: `Status successfully updated to ${targetStatus}.`,
    data: updatedComplaint,
  });
}
