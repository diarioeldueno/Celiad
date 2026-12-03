import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  isAdminAccessConfigured,
  isValidAdminSessionToken,
} from "@/lib/admin-session";

export function proxy(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;

  if (isAdminAccessConfigured() && isValidAdminSessionToken(token)) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set(
    "next",
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );

  const response = NextResponse.redirect(loginUrl);

  // Una cookie vencida o adulterada no debe quedar guardada en el navegador.
  if (token) {
    response.cookies.delete(ADMIN_SESSION_COOKIE);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
