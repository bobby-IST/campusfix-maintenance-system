import { createClient } from "./client";
import { ComplaintCategory, ComplaintPriority, ComplaintStatus } from "@/types";

export interface CreateComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  building: string;
  block: string;
  floor: string;
  roomNumber: string;
  imageUrls?: string[];
  aiSuggestedCategory?: string;
  aiSuggestedPriority?: string;
  aiSummary?: string;
  aiSuggestedActions?: string[];
}

/**
 * Creates a new complaint in Supabase database.
 * If user is authenticated, uses their auth.uid(); otherwise connects to the demo profile.
 */
export async function createComplaintInDb(input: CreateComplaintInput) {
  const supabase = createClient();

  // 1. Get current logged in user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const studentId = user?.id;

  // 2. Insert complaint record
  const { data: complaint, error } = await supabase
    .from("complaints")
    .insert({
      student_id: studentId,
      title: input.title,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: "pending" as ComplaintStatus,
      building: input.building,
      block: input.block,
      floor: input.floor,
      room_number: input.roomNumber,
      image_urls: input.imageUrls || [],
      ai_suggested_category: input.aiSuggestedCategory,
      ai_suggested_priority: input.aiSuggestedPriority,
      ai_summary: input.aiSummary,
      ai_suggested_actions: input.aiSuggestedActions || [],
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  // 3. Create initial status history entry
  await supabase.from("complaint_updates").insert({
    complaint_id: complaint.id,
    user_id: studentId,
    previous_status: "pending",
    new_status: "pending",
    remarks: "Complaint submitted via student portal.",
    is_internal: false,
  });

  return complaint;
}

/**
 * Fetches complaints respecting Supabase RLS policies.
 */
export async function fetchComplaintsFromDb() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("complaints")
    .select(`
      *,
      student:student_id (id, full_name, email, phone, department),
      assigned_technician:assigned_to (id, full_name, email, phone, department),
      updates:complaint_updates (
        id,
        user_id,
        previous_status,
        new_status,
        remarks,
        is_internal,
        created_at,
        updater:user_id (full_name, role)
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

/**
 * Updates complaint status and appends an entry to complaint_updates.
 */
export async function updateComplaintStatusInDb(
  complaintId: string,
  newStatus: ComplaintStatus,
  remarks: string
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Fetch current status
  const { data: current } = await supabase
    .from("complaints")
    .select("status, student_id, ticket_number")
    .eq("id", complaintId)
    .single();

  const previousStatus = current?.status || "pending";

  // 2. Update complaint
  const { error: updateError } = await supabase
    .from("complaints")
    .update({
      status: newStatus,
      resolved_at: newStatus === "resolved" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", complaintId);

  if (updateError) {
    throw new Error(updateError.message);
  }

  // 3. Add to complaint_updates audit log
  await supabase.from("complaint_updates").insert({
    complaint_id: complaintId,
    user_id: user?.id,
    previous_status: previousStatus,
    new_status: newStatus,
    remarks: remarks || `Status changed to ${newStatus}.`,
    is_internal: false,
  });

  // 4. Create in-app notification for the student
  if (current?.student_id) {
    await supabase.from("notifications").insert({
      user_id: current.student_id,
      complaint_id: complaintId,
      title: `Ticket ${current.ticket_number} Updated`,
      message: `Your maintenance ticket status has been changed to ${newStatus}.`,
      is_read: false,
    });
  }
}

/**
 * Assigns maintenance staff to a complaint.
 */
export async function assignStaffInDb(
  complaintId: string,
  staffId: string,
  notes?: string
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Update complaints table
  const { error } = await supabase
    .from("complaints")
    .update({
      assigned_to: staffId,
      status: "assigned" as ComplaintStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", complaintId);

  if (error) {
    throw new Error(error.message);
  }

  // 2. Insert into complaint_assignments table
  await supabase.from("complaint_assignments").insert({
    complaint_id: complaintId,
    staff_id: staffId,
    assigned_by: user?.id,
    notes: notes || "Assigned via administrative dispatch board.",
    is_active: true,
  });

  // 3. Insert audit log in complaint_updates
  await supabase.from("complaint_updates").insert({
    complaint_id: complaintId,
    user_id: user?.id,
    previous_status: "pending",
    new_status: "assigned",
    remarks: `Dispatched to technician.`,
    is_internal: false,
  });
}

