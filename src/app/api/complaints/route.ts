import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, apiErrorResponse } from "@/lib/api-auth";
import { getApiComplaints, updateApiComplaints } from "@/lib/api-store";
import { Complaint, ComplaintCategory, ComplaintPriority, ComplaintStatus } from "@/types";
import { dispatchWebhookEvent } from "@/lib/webhooks";
import { CreateComplaintSchema } from "@/lib/validations";

/**
 * GET /api/complaints
 * Retrieves complaints with optional filtering and pagination
 */
export async function GET(req: NextRequest) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const building = searchParams.get("building");
  const search = searchParams.get("search");
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = parseInt(searchParams.get("limit") || "10", 10);

  let filtered = [...getApiComplaints()];

  if (category) {
    filtered = filtered.filter((c) => c.category.toLowerCase() === category.toLowerCase());
  }

  if (status) {
    filtered = filtered.filter((c) => c.status.toLowerCase() === status.toLowerCase());
  }

  if (priority) {
    filtered = filtered.filter((c) => c.priority.toLowerCase() === priority.toLowerCase());
  }

  if (building) {
    filtered = filtered.filter((c) =>
      c.building.toLowerCase().includes(building.toLowerCase())
    );
  }

  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.roomNumber.toLowerCase().includes(q)
    );
  }

  const total = filtered.length;
  const startIndex = (page - 1) * limit;
  const paginated = filtered.slice(startIndex, startIndex + limit);

  return NextResponse.json({
    data: paginated,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: startIndex + limit < total,
    },
  });
}

/**
 * POST /api/complaints
 * Creates a new complaint via external API and dispatches webhook
 */
export async function POST(req: NextRequest) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const rawBody = await req.json().catch(() => null);
  if (!rawBody) {
    return apiErrorResponse("Invalid JSON payload", 400);
  }

  const parsed = CreateComplaintSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiErrorResponse(
      parsed.error.issues[0]?.message || "Validation error.",
      400,
      parsed.error.flatten().fieldErrors
    );
  }

  const body = parsed.data;

  const validCategories: ComplaintCategory[] = [
    "electrical",
    "plumbing",
    "furniture",
    "cleaning",
    "internet",
    "classroom_equipment",
    "other",
  ];

  const validPriorities: ComplaintPriority[] = ["low", "medium", "high", "critical"];

  const catLower = body.category?.toLowerCase() as ComplaintCategory;
  const category: ComplaintCategory = validCategories.includes(catLower)
    ? catLower
    : "other";

  const prioLower = body.priority?.toLowerCase() as ComplaintPriority;
  const priority: ComplaintPriority = validPriorities.includes(prioLower)
    ? prioLower
    : "medium";

  const currentList = getApiComplaints();
  const seq = 100 + currentList.length + 1;
  const ticketNumber = `CMP-2026-${seq}`;
  const newId = `cmp-${Date.now()}`;
  const timestamp = new Date().toISOString();

  const newComplaint: Complaint = {
    id: newId,
    ticketNumber,
    studentId: body.studentId || "ext-api-client",
    studentName: body.studentName || "External Portal User",
    studentEmail: body.studentEmail || "external.system@college.edu",
    studentPhone: body.studentPhone,
    department: body.department || "Campus Operations",
    title: body.title.trim(),
    description: body.description.trim(),
    category,
    priority,
    status: "pending" as ComplaintStatus,
    building: body.building.trim(),
    block: body.block || "Block A",
    floor: body.floor || "Ground Floor",
    roomNumber: body.roomNumber.trim(),
    imageUrls: Array.isArray(body.imageUrls) ? body.imageUrls : [],
    updates: [
      {
        id: `upd-${Date.now()}`,
        complaintId: newId,
        userId: "api-client",
        userName: auth.keyInfo?.name || "API External Client",
        userRole: "admin",
        previousStatus: "pending",
        newStatus: "pending",
        remarks: "Complaint submitted via External Developer REST API.",
        createdAt: timestamp,
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  updateApiComplaints([newComplaint, ...currentList]);

  // Dispatch Webhook Notification Asynchronously
  dispatchWebhookEvent("complaint.submitted", newComplaint).catch((err) =>
    console.error("Webhook dispatch error:", err)
  );

  return NextResponse.json(
    {
      message: "Complaint registered successfully.",
      data: newComplaint,
    },
    { status: 201 }
  );
}
