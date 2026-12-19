import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSignedDeviceCookieValue,
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  DEVICE_COOKIE_NAME,
  verifySignedDeviceCookieValue,
} from "@/lib/deviceCookie";
import { getSupabaseConfig } from "@/lib/supabase/config";

const PUBLIC_PAGE_PATHS = new Set([
  "/",
  "/privacy",
  "/login",
  "/signup",
  "/auth/callback",
  "/icon.svg",
  "/apple-icon",
  "/opengraph-image",
  "/twitter-image",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
  "/sw.js",
]);

function applyDeviceCookie(response: NextResponse, cookieValue: string) {
  response.cookies.set(DEVICE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const existingRawDeviceCookie = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
  const existingDeviceId = verifySignedDeviceCookieValue(
    existingRawDeviceCookie
  );
  let newDeviceCookieValue: string | null = null;
  if (!existingDeviceId) {
    newDeviceCookieValue = createSignedDeviceCookieValue().cookieValue;
    request.cookies.set(DEVICE_COOKIE_NAME, newDeviceCookieValue);
  }

  const config = getSupabaseConfig();
  if (!config) {
    const res = NextResponse.next({ request });
    if (newDeviceCookieValue) {
      applyDeviceCookie(res, newDeviceCookieValue);
    }
    return res;
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh session if expired; required by @supabase/ssr.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isApiRoute = pathname.startsWith("/api/");
  if (isApiRoute) {
    if (newDeviceCookieValue) {
      applyDeviceCookie(supabaseResponse, newDeviceCookieValue);
    }
    return supabaseResponse;
  }

  const isPublicPage = PUBLIC_PAGE_PATHS.has(pathname);

  if (!user && !isPublicPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    const redirectRes = NextResponse.redirect(loginUrl);
    if (newDeviceCookieValue) {
      applyDeviceCookie(redirectRes, newDeviceCookieValue);
    }
    return redirectRes;
  }

  if (
    user &&
    (pathname === "/" || pathname === "/login" || pathname === "/signup")
  ) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = "/app";
    appUrl.search = "";
    const redirectRes = NextResponse.redirect(appUrl);
    if (newDeviceCookieValue) {
      applyDeviceCookie(redirectRes, newDeviceCookieValue);
    }
    return redirectRes;
  }

  if (newDeviceCookieValue) {
    applyDeviceCookie(supabaseResponse, newDeviceCookieValue);
  }
  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon\\.svg|apple-icon|opengraph-image|twitter-image|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|sw\\.js|.*\\.html$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
