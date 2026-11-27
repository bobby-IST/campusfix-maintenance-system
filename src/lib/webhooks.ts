import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export type WebhookEventType =
  | "complaint.submitted"
  | "complaint.assigned"
  | "complaint.status_updated"
  | "complaint.resolved";

export interface WebhookSubscription {
  id: string;
  url: string;
  secret: string;
  eventTypes: WebhookEventType[];
  isActive: boolean;
  createdAt: string;
}

export interface WebhookLog {
  id: string;
  webhookId: string;
  url: string;
  event: WebhookEventType;
  payload: any;
  responseStatus?: number;
  responseBody?: string;
  errorMessage?: string;
  dispatchedAt: string;
  durationMs: number;
  success: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __globalWebhookSubscriptions: WebhookSubscription[] | undefined;
  // eslint-disable-next-line no-var
  var __globalWebhookLogs: WebhookLog[] | undefined;
}

if (!globalThis.__globalWebhookSubscriptions) {
  globalThis.__globalWebhookSubscriptions = [];
}
if (!globalThis.__globalWebhookLogs) {
  globalThis.__globalWebhookLogs = [];
}

const inMemorySubscriptions: WebhookSubscription[] = globalThis.__globalWebhookSubscriptions;
const inMemoryLogs: WebhookLog[] = globalThis.__globalWebhookLogs;

/**
 * Validates a webhook URL and protects against Server-Side Request Forgery (SSRF)
 */
export function validateWebhookUrl(urlString: string): {
  valid: boolean;
  error?: string;
} {
  try {
    const parsed = new URL(urlString);

    // 1. Must be http or https
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        error: "Webhook URL must use HTTP or HTTPS protocol.",
      };
    }

    const host = parsed.hostname.toLowerCase();

    // 2. SSRF check for cloud metadata & link-local (always blocked)
    if (
      host === "169.254.169.254" ||
      host.startsWith("169.254.") ||
      host === "metadata.google.internal" ||
      host === "instance-data"
    ) {
      return {
        valid: false,
        error: "SSRF Protection: Access to cloud metadata endpoints is prohibited.",
      };
    }

    // 3. In production, prevent local network / loopback targets
    if (process.env.NODE_ENV === "production") {
      const isLoopback =
        host === "localhost" ||
        host.startsWith("127.") ||
        host === "0.0.0.0" ||
        host === "::1" ||
        host === "[::1]";
      const isPrivateIP =
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host) ||
        host.startsWith("fc") ||
        host.startsWith("fd") ||
        host.startsWith("fe80");

      if (isLoopback || isPrivateIP) {
        return {
          valid: false,
          error:
            "SSRF Protection: Webhooks targeting private or loopback networks are blocked in production.",
        };
      }
    }

    return { valid: true };
  } catch {
    return { valid: false, error: "Malformed webhook URL." };
  }
}

/**
 * Generates an HMAC SHA-256 signature for the webhook payload
 */
export function signWebhookPayload(
  payloadString: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadString)
    .digest("hex");
}

/**
 * Registers a new webhook subscription
 */
export function addWebhookSubscription(
  url: string,
  eventTypes: WebhookEventType[],
  secret?: string
): WebhookSubscription {
  const validation = validateWebhookUrl(url);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const generatedSecret =
    secret || `whsec_${crypto.randomBytes(20).toString("hex")}`;
  const sub: WebhookSubscription = {
    id: `wh_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    url,
    secret: generatedSecret,
    eventTypes,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  inMemorySubscriptions.push(sub);
  return sub;
}

export function getWebhookSubscriptions(): WebhookSubscription[] {
  return inMemorySubscriptions;
}

export function getWebhookLogs(): WebhookLog[] {
  return inMemoryLogs;
}

export function deleteWebhookSubscription(id: string): boolean {
  const index = inMemorySubscriptions.findIndex((s) => s.id === id);
  if (index !== -1) {
    inMemorySubscriptions.splice(index, 1);
    return true;
  }
  return false;
}

export function toggleWebhookSubscription(id: string): WebhookSubscription | null {
  const sub = inMemorySubscriptions.find((s) => s.id === id);
  if (sub) {
    sub.isActive = !sub.isActive;
    return sub;
  }
  return null;
}

/**
 * Dispatches a webhook notification to all subscribed endpoints with HMAC signing and error handling
 */
export async function dispatchWebhookEvent(
  event: WebhookEventType,
  complaintData: any
): Promise<WebhookLog[]> {
  const payload = {
    event,
    complaintId: complaintData.id || complaintData.ticketNumber,
    timestamp: new Date().toISOString(),
    data: complaintData,
  };

  const payloadString = JSON.stringify(payload);
  const matchingSubs = inMemorySubscriptions.filter(
    (s) => s.isActive && s.eventTypes.includes(event)
  );

  const deliveryLogs: WebhookLog[] = [];

  for (const sub of matchingSubs) {
    const startTime = Date.now();
    const deliveryId = `del_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = new Date().toISOString();
    const signature = signWebhookPayload(payloadString, sub.secret);

    let success = false;
    let responseStatus: number | undefined;
    let responseBody: string | undefined;
    let errorMessage: string | undefined;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch(sub.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "CampusFix-Webhook-Dispatcher/1.0",
          "X-Webhook-Event": event,
          "X-Webhook-Delivery": deliveryId,
          "X-Webhook-Timestamp": timestamp,
          "X-Webhook-Signature": `sha256=${signature}`,
        },
        body: payloadString,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      responseStatus = response.status;
      responseBody = await response.text().catch(() => "");
      success = response.ok;
    } catch (err: any) {
      success = false;
      errorMessage = err.name === "AbortError" ? "Delivery timed out (5s limit)" : err.message;
    }

    const durationMs = Date.now() - startTime;
    const log: WebhookLog = {
      id: deliveryId,
      webhookId: sub.id,
      url: sub.url,
      event,
      payload,
      responseStatus,
      responseBody: responseBody ? responseBody.slice(0, 500) : undefined,
      errorMessage,
      dispatchedAt: timestamp,
      durationMs,
      success,
    };

    inMemoryLogs.unshift(log);
    deliveryLogs.push(log);
  }

  return deliveryLogs;
}
