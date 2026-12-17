import { NextResponse, type NextRequest } from "next/server";

// The only HTML page is already force-dynamic. Next reads the nonce from the
// incoming policy and adds it to the bootstrap and hydration scripts.
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const publicOrigin = new URL(process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://www.bassic.jp").origin;
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    // Sandboxed srcdoc previews inherit this policy and use a public-site base URL.
    `base-uri 'self' ${publicOrigin}`,
    `style-src 'self' 'unsafe-inline' ${publicOrigin}`,
    `font-src 'self' data: ${publicOrigin}`,
    "frame-src 'self' https://maps.google.com https://www.google.com https://calendar.google.com",
    "img-src 'self' data: blob: https:",
    // The social editor saves poster images from third-party HTTPS origins.
    `connect-src 'self' https:${dev ? " ws: wss:" : ""}`
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/"] };
