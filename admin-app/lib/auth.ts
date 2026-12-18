import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { cookieName, maxAgeSeconds, verifySessionToken } from "./google-session";

const useSecureCookie = process.env.NODE_ENV === "production" || process.env.ADMIN_COOKIE_SECURE === "true";

export function isAuthenticatedRequest(request: NextRequest) {
  return verifySessionToken(request.cookies.get(cookieName)?.value);
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();

  cookieStore.set(cookieName, token, {
    httpOnly: true,
    secure: useSecureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(cookieName, "", {
    httpOnly: true,
    secure: useSecureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
}
