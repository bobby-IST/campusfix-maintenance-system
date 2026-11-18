import { NextRequest, NextResponse } from "next/server";
import { authenticateApiRequest, apiErrorResponse } from "@/lib/api-auth";
import { analyzeComplaintWithGemini } from "@/lib/gemini";

/**
 * POST /api/ai/analyze
 * External AI triage endpoint protected by API key authentication
 */
export async function POST(req: NextRequest) {
  const auth = await authenticateApiRequest(req);
  if (!auth.authenticated) {
    return apiErrorResponse(auth.error || "Unauthorized", auth.statusCode || 401);
  }

  const body = await req.json().catch(() => null);

  if (!body || typeof body.description !== "string" || body.description.trim().length < 3) {
    return apiErrorResponse(
      "Field 'description' is required and must have at least 3 characters.",
      400
    );
  }

  try {
    const analysis = await analyzeComplaintWithGemini(
      body.description.trim(),
      typeof body.location === "string" ? body.location.trim() : undefined
    );

    return NextResponse.json(
      {
        category: analysis.category,
        priority: analysis.priority,
        summary: analysis.summary,
        suggested_action: analysis.suggested_action,
        recommended_actions: analysis.recommended_actions,
        urgency_rationale: analysis.urgency_rationale,
        confidence: analysis.confidence,
        source: analysis.source,
      },
      { status: 200 }
    );
  } catch (error: any) {
    return apiErrorResponse(
      error.message || "Failed to analyze complaint with Gemini AI.",
      500
    );
  }
}

