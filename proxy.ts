import { NextResponse, type NextRequest } from "next/server";

// Optimistic redirect only: when the app runs on the Laravel backend, the dashboard needs a signed-in session.
// The real authorization happens in the Laravel API on every request.
export function proxy(req: NextRequest) {
  if (!process.env.LARAVEL_API_URL || req.cookies.get("pasta_token")) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/dashboard/:path*", "/platform/:path*"] };
