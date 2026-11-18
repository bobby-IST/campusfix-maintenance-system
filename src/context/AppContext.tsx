"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  Complaint,
  UserProfile,
  UserRole,
  ComplaintStatus,
  ComplaintPriority,
  ComplaintCategory,
  ComplaintUpdate,
} from "@/types";
import { initialComplaints, initialUsers } from "@/lib/mockData";

interface AppContextType {
  currentUser: UserProfile;
  currentRole: UserRole;
  switchRole: (role: UserRole) => void;
  users: UserProfile[];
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
  }) => string;
  updateComplaintStatus: (
    id: string,
    newStatus: ComplaintStatus,
    remarks: string
  ) => void;
  assignComplaint: (id: string, staffId: string) => void;
  updatePriority: (id: string, newPriority: ComplaintPriority) => void;
  getComplaintById: (id: string) => Complaint | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [users] = useState<UserProfile[]>(initialUsers);
  const [currentRole, setCurrentRole] = useState<UserRole>("student");
  const [complaints, setComplaints] = useState<Complaint[]>(initialComplaints);

  // Sync with localStorage on client
  useEffect(() => {
    const savedRole = localStorage.getItem("demo_role") as UserRole | null;
    if (savedRole && ["student", "staff", "admin"].includes(savedRole)) {
      setCurrentRole(savedRole);
    }
    const savedComplaints = localStorage.getItem("demo_complaints");
    if (savedComplaints) {
      try {
        setComplaints(JSON.parse(savedComplaints));
      } catch {
        // fallback to initialComplaints
      }
    }
  }, []);

  const saveComplaints = (newComplaints: Complaint[]) => {
    setComplaints(newComplaints);
    try {
      localStorage.setItem("demo_complaints", JSON.stringify(newComplaints));
    } catch {
      // localStorage error fallback
    }
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    try {
      localStorage.setItem("demo_role", role);
    } catch {
      // ignore
    }
  };

  // Find representative user for current role
  const currentUser =
    users.find((u) => u.role === currentRole) ||
    users.find((u) => u.role === "student") ||
    users[0];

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
  }): string => {
    const ticketSeq = 100 + complaints.length + 1;
    const ticketNumber = `CMP-2026-${ticketSeq}`;
    const newId = `cmp-${Date.now()}`;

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
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveComplaints([newComplaint, ...complaints]);
    return ticketNumber;
  };

  const updateComplaintStatus = (
    id: string,
    newStatus: ComplaintStatus,
    remarks: string
  ) => {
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
        createdAt: new Date().toISOString(),
      };
      return {
        ...c,
        status: newStatus,
        updatedAt: new Date().toISOString(),
        resolvedAt: newStatus === "resolved" ? new Date().toISOString() : c.resolvedAt,
        updates: [newUpdate, ...c.updates],
      };
    });
    saveComplaints(updated);
  };

  const assignComplaint = (id: string, staffId: string) => {
    const staff = users.find((u) => u.id === staffId);
    if (!staff) return;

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
        remarks: `Assigned to technician ${staff.name} (${staff.department}).`,
        createdAt: new Date().toISOString(),
      };
      return {
        ...c,
        status: "assigned" as ComplaintStatus,
        assignedTo: {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          phone: staff.phone,
          department: staff.department,
        },
        updatedAt: new Date().toISOString(),
        updates: [newUpdate, ...c.updates],
      };
    });
    saveComplaints(updated);
  };

  const updatePriority = (id: string, newPriority: ComplaintPriority) => {
    const updated = complaints.map((c) => {
      if (c.id !== id) return c;
      return {
        ...c,
        priority: newPriority,
        updatedAt: new Date().toISOString(),
      };
    });
    saveComplaints(updated);
  };

  const getComplaintById = (id: string) => {
    return complaints.find((c) => c.id === id || c.ticketNumber === id);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole,
        switchRole,
        users,
        complaints,
        addComplaint,
        updateComplaintStatus,
        assignComplaint,
        updatePriority,
        getComplaintById,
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

