
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Allow the login page without requiring Supabase authentication.
  if (pathname === "/login" || pathname.startsWith("/login/")) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Validate environment variables at runtime.
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error(
      "[Middleware] Missing Supabase environment variables."
    );

    return new NextResponse("Server configuration error", {
      status: 500,
    });
  }

  let response = NextResponse.next({
    request,
  });

  try {
    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },

          setAll(cookiesToSet) {
            // Update request cookies.
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });

            // Recreate response with updated request.
            response = NextResponse.next({
              request,
            });

            // Update response cookies.
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    // Verify the authenticated user with Supabase.
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("[Middleware] Supabase auth error:", error);
    }

    // Redirect unauthenticated users to login.
    if (!user) {
      const redirectResponse = NextResponse.redirect(
        new URL("/login", request.url)
      );

      // Preserve any cookies refreshed by Supabase.
      response.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie);
      });

      return redirectResponse;
    }

    return response;

  } catch (error) {
    console.error(
      "[Middleware] Unexpected middleware error:",
      error
    );

    return new NextResponse("Authentication service unavailable", {
      status: 503,
    });
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
