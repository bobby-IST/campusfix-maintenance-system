import { initialComplaints } from "@/lib/mockData";
import { Complaint } from "@/types";

declare global {
  // eslint-disable-next-line no-var
  var __globalApiComplaints: Complaint[] | undefined;
}

// Global in-memory store for complaints accessed by REST API routes
if (!globalThis.__globalApiComplaints) {
  globalThis.__globalApiComplaints = [...initialComplaints];
}

export function getApiComplaints(): Complaint[] {
  if (!globalThis.__globalApiComplaints) {
    globalThis.__globalApiComplaints = [...initialComplaints];
  }
  return globalThis.__globalApiComplaints;
}

export function updateApiComplaints(updated: Complaint[]): void {
  globalThis.__globalApiComplaints = updated;
}
