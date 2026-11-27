import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  const isConfigured =
    supabaseUrl &&
    !supabaseUrl.includes("your-project") &&
    supabaseAnonKey &&
    !supabaseAnonKey.includes("your-supabase");

  if (!isConfigured) {
    return response;
  }

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: any) {
          request.cookies.set({ name, value: "", ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value: "", ...options });
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Enforce Role-Based Access Control (RBAC) for authenticated Supabase sessions
    if (user) {
      const role = user.user_metadata?.role as string | undefined;
      const pathname = request.nextUrl.pathname;

      if (role === "student" && (pathname.startsWith("/admin") || pathname.startsWith("/staff"))) {
        return NextResponse.redirect(new URL("/student", request.url));
      }

      if (role === "staff" && pathname.startsWith("/admin")) {
        return NextResponse.redirect(new URL("/staff", request.url));
      }
    }
  } catch {
    // Allow graceful fallback if network/Supabase is temporarily unreachable
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

