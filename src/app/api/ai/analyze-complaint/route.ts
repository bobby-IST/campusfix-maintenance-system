import { NextRequest, NextResponse } from "next/server";
import { analyzeComplaintWithGemini } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);

    if (!body || typeof body.description !== "string" || body.description.trim().length < 3) {
      return NextResponse.json(
        {
          error: "Invalid request payload. 'description' string with at least 3 characters is required.",
        },
        { status: 400 }
      );
    }

    const { description, location } = body;

    const analysis = await analyzeComplaintWithGemini(
      description.trim(),
      typeof location === "string" ? location.trim() : undefined
    );

    return NextResponse.json(analysis, { status: 200 });
  } catch (error: any) {
    console.error("AI Analysis Route Error:", error);
    return NextResponse.json(
      {
        error: "Failed to perform AI complaint analysis.",
        details: error?.message || "Internal server error",
      },
      { status: 500 }
    );
  }
}

