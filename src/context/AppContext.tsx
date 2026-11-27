"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  Complaint,
  ComplaintAiAnalysis,
  UserProfile,
  UserRole,
  ComplaintStatus,
  ComplaintPriority,
  ComplaintCategory,
  ComplaintUpdate,
  AppNotification,
} from "@/types";
import { initialComplaints, initialUsers } from "@/lib/mockData";
import { createClient } from "@/lib/supabase/client";
import {
  createComplaintInDb,
  updateComplaintStatusInDb,
  assignStaffInDb,
  fetchComplaintsFromDb,
  updatePriorityInDb,
  updateCategoryInDb,
  saveAiAnalysisInDb,
  fetchNotificationsFromDb,
  markNotificationReadInDb,
  fetchProfilesFromDb,
} from "@/lib/supabase/complaints";

interface AppContextType {
  currentUser: UserProfile;
  currentRole: UserRole;
  isSupabaseAuthenticated: boolean;
  switchRole: (role: UserRole) => void;
  users: UserProfile[];
  addUser: (user: Omit<UserProfile, "id" | "createdAt">) => UserProfile;
  toggleUserStatus: (userId: string) => void;
  complaints: Complaint[];
  addComplaint: (newComplaint: {
    title: string;
    description: string;
    category: ComplaintCategory;
    priority: ComplaintPriority;
    building: string;
    block: string;
    floor: string;
    roomNumber: string;
    imageUrls?: string[];
    aiAnalysis?: ComplaintAiAnalysis;
  }) => string;
  updateComplaintStatus: (
    id: string,
    newStatus: ComplaintStatus,
    remarks: string,
    isInternal?: boolean
  ) => void;
  assignComplaint: (id: string, staffId: string, notes?: string) => void;
  updatePriority: (id: string, newPriority: ComplaintPriority) => void;
  updateCategory: (id: string, newCategory: ComplaintCategory) => void;
  setComplaintAiAnalysis: (id: string, analysis: ComplaintAiAnalysis) => void;
  getComplaintById: (id: string) => Complaint | undefined;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const initialNotifications: AppNotification[] = [
  {
    id: "notif-1",
    userId: "user-student-1",
    targetRole: "student",
    complaintId: "cmp-001",
    ticketNumber: "CMP-2026-101",
    title: "CMP-2026-101 In Progress",
    message: "Plumber Suresh Nair arrived at Block B 2nd floor corridor.",
    isRead: false,
    createdAt: "2026-03-01T10:05:00Z",
  },
  {
    id: "notif-2",
    userId: "user-admin-1",
    targetRole: "admin",
    complaintId: "cmp-002",
    ticketNumber: "CMP-2026-102",
    title: "Critical Hazard Escalation",
    message: "AI detected electrical arc hazard in Room 304 (Lab 3).",
    isRead: false,
    createdAt: "2026-03-01T11:02:00Z",
  },
  {
    id: "notif-3",
    userId: "user-staff-2",
    targetRole: "staff",
    complaintId: "cmp-001",
    ticketNumber: "CMP-2026-101",
    title: "Work Order Dispatched",
    message: "High priority plumbing leak assigned in Dr. APJ Abdul Kalam Block.",
    isRead: false,
    createdAt: "2026-03-01T09:30:00Z",
  },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

async function syncWithServerApi(payload: {
  action: "create" | "assign" | "status_update" | "priority_update" | "sync_all";
  complaint?: Complaint;
  complaints?: Complaint[];
}) {
  try {
    await fetch("/api/internal/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // non-blocking background sync
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [currentRole, setCurrentRole] = useState<UserRole>("student");
  const [authUser, setAuthUser] = useState<UserProfile | null>(null);
  const [isSupabaseAuthenticated, setIsSupabaseAuthenticated] = useState(false);
  const [complaints, setComplaints] = useState<Complaint[]>(initialComplaints);
  const [notifications, setNotifications] =
    useState<AppNotification[]>(initialNotifications);

  // Hydrate from localStorage and check active Supabase Auth session
  useEffect(() => {
    const savedRole = localStorage.getItem("demo_role") as UserRole | null;
    if (savedRole && ["student", "staff", "admin"].includes(savedRole)) {
      setCurrentRole(savedRole);
    }

    const savedUsers = localStorage.getItem("demo_users");
    if (savedUsers) {
      try {
        setUsers(JSON.parse(savedUsers));
      } catch {
        // fallback
      }
    }

    const savedComplaints = localStorage.getItem("demo_complaints");
    if (savedComplaints) {
      try {
        const parsed = JSON.parse(savedComplaints);
        setComplaints(parsed);
        syncWithServerApi({ action: "sync_all", complaints: parsed });
      } catch {
        // fallback
      }
    }

    const savedNotifs = localStorage.getItem("demo_notifications");
    if (savedNotifs) {
      try {
        setNotifications(JSON.parse(savedNotifs));
      } catch {
        // fallback
      }
    }

    // Check active Supabase session if configured
    const checkSupabaseSession = async () => {
      try {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (!url || url.includes("your-project")) return;

        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          setIsSupabaseAuthenticated(true);
          const role = (user.user_metadata?.role as UserRole) || "student";
          setCurrentRole(role);
          setAuthUser({
            id: user.id,
            name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Campus User",
            email: user.email || "",
            role,
            department: user.user_metadata?.department || "General",
            phone: user.user_metadata?.phone,
            studentId: user.user_metadata?.student_id,
            createdAt: user.created_at,
          });

          // Try loading real database complaints via RLS
          const dbComplaints = await fetchComplaintsFromDb().catch(() => null);
          if (dbComplaints && dbComplaints.length > 0) {
            const mapped: Complaint[] = dbComplaints.map((row: any) => ({
              id: row.id,
              ticketNumber: row.ticket_number,
              studentId: row.student_id,
              studentName: row.student?.full_name || "Campus Student",
              studentEmail: row.student?.email || "",
              studentPhone: row.student?.phone,
              department: row.student?.department || "General",
              title: row.title,
              description: row.description,
              category: row.category,
              priority: row.priority,
              status: row.status,
              building: row.building,
              block: row.block,
              floor: row.floor,
              roomNumber: row.room_number,
              imageUrls: row.image_urls || [],
              assignedTo: row.assigned_technician
                ? {
                    id: row.assigned_technician.id,
                    name: row.assigned_technician.full_name,
                    email: row.assigned_technician.email,
                    phone: row.assigned_technician.phone,
                    department: row.assigned_technician.department,
                  }
                : undefined,
              aiAnalysis: row.ai_summary
                ? {
                    suggestedCategory: row.ai_suggested_category || row.category,
                    suggestedPriority: row.ai_suggested_priority || row.priority,
                    confidence: 0.95,
                    summary: row.ai_summary,
                    urgencyReason: "Analyzed via Google Gemini AI",
                    recommendedActions: row.ai_suggested_actions || [],
                  }
                : undefined,
              updates: (row.updates || []).map((u: any) => ({
                id: u.id,
                complaintId: row.id,
                userId: u.user_id,
                userName: u.updater?.full_name || "System User",
                userRole: u.updater?.role || "staff",
                previousStatus: u.previous_status,
                newStatus: u.new_status,
                remarks: u.remarks,
                isInternal: u.is_internal,
                createdAt: u.created_at,
              })),
              createdAt: row.created_at,
              updatedAt: row.updated_at,
              resolvedAt: row.resolved_at,
            }));
            setComplaints(mapped);
          }

          // Load real profiles & notifications from Supabase
          const dbProfiles = await fetchProfilesFromDb().catch(() => null);
          if (dbProfiles && dbProfiles.length > 0) {
            setUsers(
              dbProfiles.map((p: any) => ({
                id: p.id,
                name: p.full_name,
                email: p.email,
                role: p.role,
                department: p.department || "General",
                phone: p.phone,
                studentId: p.student_id,
                employeeId: p.employee_id,
                isActive: p.is_active !== false,
                createdAt: p.created_at,
              }))
            );
          }

          const dbNotifs = await fetchNotificationsFromDb().catch(() => null);
          if (dbNotifs && dbNotifs.length > 0) {
            setNotifications(
              dbNotifs.map((n: any) => ({
                id: n.id,
                userId: n.user_id,
                targetRole: role,
                complaintId: n.complaint_id,
                ticketNumber: n.complaint?.ticket_number || "",
                title: n.title,
                message: n.message,
                isRead: n.is_read,
                createdAt: n.created_at,
              }))
            );
          }
        }
      } catch {
        // Silently ignore if Supabase offline/unconfigured
      }
    };

    checkSupabaseSession();
  }, []);

  const saveComplaints = (newComplaints: Complaint[]) => {
    setComplaints(newComplaints);
    try {
      localStorage.setItem("demo_complaints", JSON.stringify(newComplaints));
    } catch {
      // ignore
    }
  };

  const saveUsers = (newUsers: UserProfile[]) => {
    setUsers(newUsers);
    try {
      localStorage.setItem("demo_users", JSON.stringify(newUsers));
    } catch {
      // ignore
    }
  };

  const saveNotifications = (newNotifs: AppNotification[]) => {
    setNotifications(newNotifs);
    try {
      localStorage.setItem("demo_notifications", JSON.stringify(newNotifs));
    } catch {
      // ignore
    }
  };

  const pushNotification = (notif: Omit<AppNotification, "id" | "isRead" | "createdAt">) => {
    const newNotif: AppNotification = {
      ...notif,
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    saveNotifications([newNotif, ...notifications]);
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    try {
      localStorage.setItem("demo_role", role);
    } catch {
      // ignore
    }
  };

  const currentUser =
    (isSupabaseAuthenticated && authUser && authUser.role === currentRole
      ? authUser
      : null) ||
    users.find((u) => u.role === currentRole) ||
    users.find((u) => u.role === "student") ||
    users[0];

  const addUser = (userData: Omit<UserProfile, "id" | "createdAt">): UserProfile => {
    const created: UserProfile = {
      ...userData,
      id: `user-${userData.role}-${Date.now()}`,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    saveUsers([created, ...users]);
    return created;
  };

  const toggleUserStatus = (userId: string) => {
    const updated = users.map((u) =>
      u.id === userId ? { ...u, isActive: u.isActive === false ? true : false } : u
    );
    saveUsers(updated);
  };

  const addComplaint = (data: {
    title: string;
    description: string;
    category: ComplaintCategory;
    priority: ComplaintPriority;
    building: string;
    block: string;
    floor: string;
    roomNumber: string;
    imageUrls?: string[];
    aiAnalysis?: ComplaintAiAnalysis;
  }): string => {
    const ticketSeq = 100 + complaints.length + 1;
    const ticketNumber = `CMP-2026-${ticketSeq}`;
    const newId = `cmp-${Date.now()}`;
    const now = new Date().toISOString();

    const newComplaint: Complaint = {
      id: newId,
      ticketNumber,
      studentId: currentUser.id,
      studentName: currentUser.name,
      studentEmail: currentUser.email,
      studentPhone: currentUser.phone,
      department: currentUser.department,
      title: data.title,
      description: data.description,
      category: data.category,
      priority: data.priority,
      status: "pending",
      building: data.building,
      block: data.block,
      floor: data.floor,
      roomNumber: data.roomNumber,
      imageUrls: data.imageUrls || [],
      aiAnalysis: data.aiAnalysis,
      updates: [
        {
          id: `upd-${Date.now()}`,
          complaintId: newId,
          userId: currentUser.id,
          userName: currentUser.name,
          userRole: currentUser.role,
          previousStatus: "pending",
          newStatus: "pending",
          remarks: "Complaint submitted via student portal.",
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    saveComplaints([newComplaint, ...complaints]);
    syncWithServerApi({ action: "create", complaint: newComplaint });

    pushNotification({
      userId: "user-admin-1",
      targetRole: "admin",
      complaintId: newId,
      ticketNumber,
      title: `New ${data.priority.toUpperCase()} Complaint: ${ticketNumber}`,
      message: `${currentUser.name} reported "${data.title}" in ${data.building}.`,
    });

    if (isSupabaseAuthenticated) {
      createComplaintInDb({
        ...data,
        aiSuggestedCategory: data.aiAnalysis?.suggestedCategory,
        aiSuggestedPriority: data.aiAnalysis?.suggestedPriority,
        aiSummary: data.aiAnalysis?.summary,
        aiSuggestedActions: data.aiAnalysis?.recommendedActions,
      }).catch(() => {});
    }

    return ticketNumber;
  };

  const updateComplaintStatus = (
    id: string,
    newStatus: ComplaintStatus,
    remarks: string,
    isInternal: boolean = false
  ) => {
    let targetComplaint: Complaint | undefined;
    const now = new Date().toISOString();

    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      const newUpdate: ComplaintUpdate = {
        id: `upd-${Date.now()}`,
        complaintId: id,
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        previousStatus: c.status,
        newStatus,
        remarks: remarks || `Status transitioned to ${newStatus}.`,
        isInternal,
        createdAt: now,
      };
      targetComplaint = {
        ...c,
        status: newStatus,
        updatedAt: now,
        resolvedAt: newStatus === "resolved" ? now : c.resolvedAt,
        updates: [newUpdate, ...c.updates],
      };
      return targetComplaint;
    });

    saveComplaints(updated);

    if (targetComplaint) {
      syncWithServerApi({ action: "status_update", complaint: targetComplaint });

      if (!isInternal) {
        pushNotification({
          userId: targetComplaint.studentId,
          targetRole: "student",
          complaintId: targetComplaint.id,
          ticketNumber: targetComplaint.ticketNumber,
          title: `${targetComplaint.ticketNumber} Updated to ${newStatus.replace("_", " ").toUpperCase()}`,
          message: remarks || `Status changed by ${currentUser.name}.`,
        });
      }

      if (isSupabaseAuthenticated) {
        updateComplaintStatusInDb(id, newStatus, remarks, isInternal).catch(() => {});
      }
    }
  };

  const assignComplaint = (id: string, staffId: string, notes?: string) => {
    const staff = users.find((u) => u.id === staffId);
    if (!staff) return;

    let targetComplaint: Complaint | undefined;
    const now = new Date().toISOString();

    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      const newUpdate: ComplaintUpdate = {
        id: `upd-${Date.now()}`,
        complaintId: id,
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        previousStatus: c.status,
        newStatus: "assigned",
        remarks:
          notes ||
          `Assigned to technician ${staff.name} (${staff.department}).`,
        createdAt: now,
      };
      targetComplaint = {
        ...c,
        status: "assigned" as ComplaintStatus,
        assignedTo: {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          phone: staff.phone,
          department: staff.department,
        },
        updatedAt: now,
        updates: [newUpdate, ...c.updates],
      };
      return targetComplaint;
    });

    saveComplaints(updated);

    if (targetComplaint) {
      syncWithServerApi({ action: "assign", complaint: targetComplaint });

      pushNotification({
        userId: targetComplaint.studentId,
        targetRole: "student",
        complaintId: targetComplaint.id,
        ticketNumber: targetComplaint.ticketNumber,
        title: `Technician Assigned: ${targetComplaint.ticketNumber}`,
        message: `${staff.name} (${staff.department}) has been dispatched to your ticket.`,
      });

      pushNotification({
        userId: staff.id,
        targetRole: "staff",
        complaintId: targetComplaint.id,
        ticketNumber: targetComplaint.ticketNumber,
        title: `New Work Order Assigned`,
        message: `${targetComplaint.ticketNumber}: ${targetComplaint.title} at ${targetComplaint.building}.`,
      });

      if (isSupabaseAuthenticated) {
        assignStaffInDb(id, staffId, notes).catch(() => {});
      }
    }
  };

  const updatePriority = (id: string, newPriority: ComplaintPriority) => {
    let targetComplaint: Complaint | undefined;
    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      targetComplaint = {
        ...c,
        priority: newPriority,
        updatedAt: new Date().toISOString(),
      };
      return targetComplaint;
    });
    saveComplaints(updated);
    if (targetComplaint) {
      syncWithServerApi({ action: "priority_update", complaint: targetComplaint });
      if (isSupabaseAuthenticated) {
        updatePriorityInDb(id, newPriority).catch(() => {});
      }
    }
  };

  const updateCategory = (id: string, newCategory: ComplaintCategory) => {
    let targetComplaint: Complaint | undefined;
    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      targetComplaint = {
        ...c,
        category: newCategory,
        updatedAt: new Date().toISOString(),
      };
      return targetComplaint;
    });
    saveComplaints(updated);
    if (targetComplaint) {
      syncWithServerApi({ action: "priority_update", complaint: targetComplaint });
      if (isSupabaseAuthenticated) {
        updateCategoryInDb(id, newCategory).catch(() => {});
      }
    }
  };

  const setComplaintAiAnalysis = (id: string, analysis: ComplaintAiAnalysis) => {
    let targetComplaint: Complaint | undefined;
    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      targetComplaint = {
        ...c,
        aiAnalysis: analysis,
        updatedAt: new Date().toISOString(),
      };
      return targetComplaint;
    });
    saveComplaints(updated);
    if (targetComplaint) {
      syncWithServerApi({ action: "priority_update", complaint: targetComplaint });
      if (isSupabaseAuthenticated) {
        saveAiAnalysisInDb(id, analysis).catch(() => {});
      }
    }
  };

  const getComplaintById = (id: string) => {
    return complaints.find((c) => c.id === id || c.ticketNumber === id);
  };

  const roleNotifications = notifications.filter(
    (n) => !n.targetRole || n.targetRole === currentRole || n.userId === currentUser.id
  );

  const unreadNotificationsCount = roleNotifications.filter((n) => !n.isRead).length;

  const markNotificationRead = (id: string) => {
    const updated = notifications.map((n) =>
      n.id === id ? { ...n, isRead: true } : n
    );
    saveNotifications(updated);
    if (isSupabaseAuthenticated) {
      markNotificationReadInDb(id).catch(() => {});
    }
  };

  const markAllNotificationsRead = () => {
    const updated = notifications.map((n) =>
      !n.targetRole || n.targetRole === currentRole || n.userId === currentUser.id
        ? { ...n, isRead: true }
        : n
    );
    saveNotifications(updated);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole,
        isSupabaseAuthenticated,
        switchRole,
        users,
        addUser,
        toggleUserStatus,
        complaints,
        addComplaint,
        updateComplaintStatus,
        assignComplaint,
        updatePriority,
        updateCategory,
        setComplaintAiAnalysis,
        getComplaintById,
        notifications: roleNotifications,
        unreadNotificationsCount,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
