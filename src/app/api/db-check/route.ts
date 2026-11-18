import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const configStatus = {
    supabaseUrlConfigured: Boolean(supabaseUrl && !supabaseUrl.includes("your-project")),
    anonKeyConfigured: Boolean(
      anonKey && !anonKey.includes("your-supabase") && !anonKey.includes("placeholder")
    ),
    serviceRoleKeyConfigured: Boolean(serviceKey && !serviceKey.includes("your-supabase")),
  };

  if (!configStatus.supabaseUrlConfigured || !configStatus.anonKeyConfigured) {
    return NextResponse.json(
      {
        status: "credentials_pending",
        message:
          "Supabase environment variables are not yet configured in .env.local.",
        configStatus,
        requiredSteps: [
          "1. Go to https://supabase.com and create a free project.",
          "2. Copy the Project URL and anon key from Project Settings > API.",
          "3. Paste them into your .env.local file.",
          "4. Run the schema script in supabase/schema.sql in the Supabase SQL Editor.",
        ],
      },
      { status: 200 }
    );
  }

  // Attempt ping to Supabase
  try {
    // Test 1: Anonymous ping
    const supabase = createClient(supabaseUrl!, anonKey!);
    const { data, error } = await supabase.from("profiles").select("count").limit(1);

    // If RLS blocked anonymous read, that's expected because profiles requires authentication!
    const isRlsProtected = error && error.message.includes("permission denied");

    // Test 2: If service role key is provided, test admin bypass
    let adminStatus = "service_role_key_not_provided";
    if (configStatus.serviceRoleKeyConfigured) {
      try {
        const adminClient = createClient(supabaseUrl!, serviceKey!);
        const { error: adminErr } = await adminClient.from("profiles").select("count").limit(1);
        adminStatus = adminErr ? `admin_error: ${adminErr.message}` : "admin_access_verified";
      } catch (e: any) {
        adminStatus = e.message;
      }
    }

    if (error && !isRlsProtected) {
      return NextResponse.json(
        {
          status: "connected_with_db_notice",
          configStatus,
          supabaseMessage: error.message,
          hint: "Ensure you have executed supabase/schema.sql in your Supabase SQL Editor.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      status: "connected_and_verified",
      projectUrl: supabaseUrl,
      configStatus,
      rlsStatus: isRlsProtected
        ? "RLS is ACTIVE and protecting user data (Anonymous access is blocked as expected)"
        : "Profiles table accessible",
      adminStatus,
      message: "Successfully connected to your live Supabase project!",
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        status: "connection_error",
        error: err.message,
      },
      { status: 500 }
    );
  }
}
