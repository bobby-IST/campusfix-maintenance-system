import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, apiErrorResponse } from "@/lib/api-auth";
import { getApiComplaints, updateApiComplaints } from "@/lib/api-store";
import { ComplaintStatus, ComplaintUpdate } from "@/types";
import { dispatchWebhookEvent } from "@/lib/webhooks";

/**
 * POST /api/complaints/[id]/assign
 * Assigns maintenance staff to a complaint
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const { id } = params;
  const body = await req.json().catch(() => null);

  if (!body || !body.staffId || !body.staffName) {
    return apiErrorResponse(
      "Fields 'staffId' and 'staffName' are required for technician assignment.",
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
  const timestamp = new Date().toISOString();

  const newUpdate: ComplaintUpdate = {
    id: `upd-${Date.now()}`,
    complaintId: current.id,
    userId: "api-client",
    userName: auth.keyInfo?.name || "API External Client",
    userRole: "admin",
    previousStatus: current.status,
    newStatus: "assigned",
    remarks: body.notes?.trim() || `Assigned to technician ${body.staffName} (${body.staffDepartment || "Maintenance"}).`,
    createdAt: timestamp,
  };

  const updatedComplaint = {
    ...current,
    status: "assigned" as ComplaintStatus,
    assignedTo: {
      id: body.staffId,
      name: body.staffName,
      email: body.staffEmail || `${body.staffName.toLowerCase().replace(" ", ".")}@staff.college.edu`,
      phone: body.staffPhone,
      department: body.staffDepartment || "Maintenance & Facilities",
    },
    updatedAt: timestamp,
    updates: [newUpdate, ...current.updates],
  };

  complaints[index] = updatedComplaint;
  updateApiComplaints([...complaints]);

  // Dispatch Webhook Notification
  dispatchWebhookEvent("complaint.assigned", updatedComplaint).catch(console.error);

  return NextResponse.json({
    message: `Complaint ${current.ticketNumber} successfully assigned to ${body.staffName}.`,
    data: updatedComplaint,
  });
}
