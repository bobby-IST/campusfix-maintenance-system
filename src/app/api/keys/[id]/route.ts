import { NextRequest, NextResponse } from "next/server";
import { revokeApiKey, apiErrorResponse } from "@/lib/api-auth";

/**
 * DELETE /api/keys/[id]
 * Revokes an existing API key so it can no longer authenticate external requests
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const revoked = await revokeApiKey(id);

  if (!revoked) {
    return apiErrorResponse(`API key '${id}' not found.`, 404);
  }

  return NextResponse.json({
    message: "API key revoked successfully.",
    id,
  });
}

