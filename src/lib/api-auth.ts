import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  isActive: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

// In-memory registry for development and test API keys
const DEV_TEST_KEY = "cmp_live_college_test_key_987654321";
const DEV_TEST_HASH = hashApiKey(DEV_TEST_KEY);

const inMemoryApiKeys: { [hash: string]: ApiKeyRecord } = {
  [DEV_TEST_HASH]: {
    id: "key-dev-master-001",
    name: "College Master Development Client",
    keyPrefix: "cmp_live_coll...",
    isActive: true,
    createdAt: new Date().toISOString(),
  },
};

/**
 * Computes SHA-256 hash of an API key
 */
export function hashApiKey(key: string): string {
  return crypto.createHash("sha256").update(key.trim()).digest("hex");
}

/**
 * Generates a cryptographically secure API key
 */
export function generateApiKey(name: string): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  const randomPart = crypto.randomBytes(24).toString("hex");
  const rawKey = `cmp_live_${randomPart}`;
  const keyHash = hashApiKey(rawKey);
  const keyPrefix = rawKey.substring(0, 14) + "...";

  inMemoryApiKeys[keyHash] = {
    id: `key-${Date.now()}`,
    name,
    keyPrefix,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  return { rawKey, keyHash, keyPrefix };
}

/**
 * Validates the API key from request headers:
 * - Checks 'Authorization: Bearer <key>'
 * - Or 'X-API-Key: <key>'
 */
export async function authenticateApiRequest(req: NextRequest): Promise<{
  authenticated: boolean;
  keyInfo?: ApiKeyRecord;
  error?: string;
  statusCode?: number;
}> {
  let token: string | null = null;

  const authHeader = req.headers.get("authorization");
  if (authHeader) {
    if (authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  if (!token) {
    token = req.headers.get("x-api-key");
  }

  if (!token) {
    return {
      authenticated: false,
      error:
        "Missing authentication credentials. Please provide an API key using 'Authorization: Bearer <key>' or 'X-API-Key: <key>' header.",
      statusCode: 401,
    };
  }

  const keyHash = hashApiKey(token);

  // 1. Check in-memory keys
  if (inMemoryApiKeys[keyHash] && inMemoryApiKeys[keyHash].isActive) {
    inMemoryApiKeys[keyHash].lastUsedAt = new Date().toISOString();
    return {
      authenticated: true,
      keyInfo: inMemoryApiKeys[keyHash],
    };
  }

  // 2. Check Supabase database if configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (
    supabaseUrl &&
    !supabaseUrl.includes("your-project") &&
    serviceKey &&
    !serviceKey.includes("your-supabase")
  ) {
    try {
      const supabase = createClient(supabaseUrl, serviceKey);
      const { data, error } = await supabase
        .from("api_keys")
        .select("*")
        .eq("key_hash", keyHash)
        .eq("is_active", true)
        .single();

      if (data && !error) {
        // Update last_used_at
        await supabase
          .from("api_keys")
          .update({ last_used_at: new Date().toISOString() })
          .eq("id", data.id);

        return {
          authenticated: true,
          keyInfo: {
            id: data.id,
            name: data.name,
            keyPrefix: data.key_prefix,
            isActive: data.is_active,
            createdAt: data.created_at,
            lastUsedAt: data.last_used_at,
          },
        };
      }
    } catch {
      // Ignore database connection failures and fall through to invalid
    }
  }

  return {
    authenticated: false,
    error: "Invalid or revoked API key.",
    statusCode: 401,
  };
}

/**
 * Standardized JSON error response
 */
export function apiErrorResponse(
  message: string,
  statusCode: number = 400,
  details?: any
) {
  return NextResponse.json(
    {
      error: {
        code: statusCode,
        message,
        details,
        timestamp: new Date().toISOString(),
      },
    },
    { status: statusCode }
  );
}

export { DEV_TEST_KEY };

