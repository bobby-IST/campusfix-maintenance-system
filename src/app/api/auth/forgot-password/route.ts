import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { ADMIN_EMAIL, STAFF_EMAIL } from "@/lib/auth-guard";
import { ForgotPasswordSchema } from "@/lib/validations";

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}${"*".repeat(Math.max(3, local.length - prefix.length))}@${domain}`;
}

/**
 * POST /api/auth/forgot-password
 * Sends a secure Supabase password recovery / update email ONLY for:
 * - Authorized Admin (ujwalm.guttedar@intellipaat.com)
 * - Authorized Staff (navaneeth.kamath@intellipaat.com)
 * - Active, already-registered allowlisted IST-2025 Student USNs
 */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => null);
    const parsed = ForgotPasswordSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const { role } = parsed.data;
    const admin = createAdminClient();
    let targetEmail = "";
    let displayName = "";

    if (role === "admin") {
      const email = (parsed.data.email || "").trim().toLowerCase();
      if (email !== ADMIN_EMAIL) {
        return NextResponse.json(
          { error: "Access denied: Only the authorized Administrator email is permitted." },
          { status: 403 }
        );
      }
      targetEmail = ADMIN_EMAIL;
      displayName = "Ujwal M Guttedar";
    } else if (role === "staff") {
      const email = (parsed.data.email || "").trim().toLowerCase();
      if (email !== STAFF_EMAIL) {
        return NextResponse.json(
          { error: "Access denied: Only the authorized Maintenance Staff email is permitted." },
          { status: 403 }
        );
      }
      targetEmail = STAFF_EMAIL;
      displayName = "Navaneeth Kamath";
    } else {
      const usn = (parsed.data.usn || "").trim().toUpperCase();
      if (!usn) {
        return NextResponse.json(
          { error: "Please enter your Student USN." },
          { status: 400 }
        );
      }

      const { data: allowed } = await admin
        .from("allowed_students")
        .select("usn, full_name, is_active")
        .eq("usn", usn)
        .eq("is_active", true)
        .maybeSingle();

      if (!allowed) {
        return NextResponse.json(
          { error: `Access denied: USN '${usn}' is not in the IST-2025 roster.` },
          { status: 403 }
        );
      }

      const { data: profile } = await admin
        .from("profiles")
        .select("email, full_name, is_active")
        .ilike("student_id", allowed.usn)
        .maybeSingle();

      if (!profile) {
        return NextResponse.json(
          {
            error: `USN recognized (${allowed.full_name}), but no account is registered yet. Please complete Student Registration first.`,
          },
          { status: 404 }
        );
      }

      if (profile.is_active === false) {
        return NextResponse.json(
          { error: "This account is suspended. Contact the Administrator." },
          { status: 403 }
        );
      }

      targetEmail = profile.email;
      displayName = allowed.full_name;
    }

    const requestOrigin = req.nextUrl.origin;
    const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
    const baseUrl = (
      requestOrigin && !requestOrigin.includes("0.0.0.0")
        ? requestOrigin
        : configuredUrl || "http://localhost:3000"
    ).replace(/\/$/, "");

    const redirectTo = `${baseUrl}/reset-password`;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "";

    const anonClient = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        flowType: "implicit",
      },
    });

    const { error: resetErr } = await anonClient.auth.resetPasswordForEmail(
      targetEmail,
      { redirectTo }
    );

    if (resetErr) {
      return NextResponse.json(
        { error: resetErr.message || "Failed to send password update email." },
        { status: resetErr.status || 400 }
      );
    }

    const maskedEmail = maskEmailAddress(targetEmail);

    return NextResponse.json({
      sent: true,
      name: displayName,
      maskedEmail,
      message: `Password update link sent to ${maskedEmail}. Check your inbox (and spam folder) to set a new password.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to process password reset request." },
      { status: 500 }
    );
  }
}
