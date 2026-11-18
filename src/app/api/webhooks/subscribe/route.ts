import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, apiErrorResponse } from "@/lib/api-auth";
import {
  addWebhookSubscription,
  getWebhookSubscriptions,
  getWebhookLogs,
  WebhookEventType,
} from "@/lib/webhooks";

const validEventTypes: WebhookEventType[] = [
  "complaint.submitted",
  "complaint.assigned",
  "complaint.status_updated",
  "complaint.resolved",
];

/**
 * GET /api/webhooks/subscribe
 * Lists all active webhook subscriptions and recent delivery logs
 */
export async function GET(req: NextRequest) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  return NextResponse.json({
    subscriptions: getWebhookSubscriptions(),
    recentDeliveryLogs: getWebhookLogs().slice(0, 20),
  });
}

/**
 * POST /api/webhooks/subscribe
 * Registers a new webhook subscription with SSRF validation and signing secret
 */
export async function POST(req: NextRequest) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const body = await req.json().catch(() => null);
  if (!body || !body.url) {
    return apiErrorResponse("Field 'url' is required.", 400);
  }

  const requestedEvents: WebhookEventType[] = Array.isArray(body.eventTypes)
    ? body.eventTypes.filter((e: any) => validEventTypes.includes(e))
    : validEventTypes;

  if (requestedEvents.length === 0) {
    return apiErrorResponse(
      `No valid eventTypes provided. Choose from: ${validEventTypes.join(", ")}`,
      400
    );
  }

  try {
    const subscription = addWebhookSubscription(
      body.url,
      requestedEvents,
      body.secret
    );

    return NextResponse.json(
      {
        message: "Webhook endpoint successfully registered.",
        subscription: {
          id: subscription.id,
          url: subscription.url,
          secret: subscription.secret,
          eventTypes: subscription.eventTypes,
          createdAt: subscription.createdAt,
          note: "Store your secret securely. Every webhook delivery includes 'X-Webhook-Signature: sha256=<hmac>' signed with this secret.",
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    return apiErrorResponse(err.message, 400);
  }
}

