import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const isOwner = token?.role === "owner" || token?.email === process.env.ADMIN_EMAIL;

    // Protect admin routes - owner only
    if (req.nextUrl.pathname.startsWith("/admin") && !isOwner) {
      return NextResponse.rewrite(new URL("/auth/error?message=forbidden", req.url));
    }

    // Protect dashboard routes - authenticated users only
    if (req.nextUrl.pathname.startsWith("/dashboard") && !token) {
      return NextResponse.rewrite(new URL("/auth/signin", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // Auth routes and webhooks are public
        if (
          req.nextUrl.pathname.startsWith("/api/auth") ||
          req.nextUrl.pathname.startsWith("/api/webhooks") ||
          req.nextUrl.pathname === "/" ||
          req.nextUrl.pathname.startsWith("/auth")
        ) {
          return true;
        }
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/api/:path*", "/auth/:path*"],
};
