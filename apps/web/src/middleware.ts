/**
 * Explicit two-surface routing for the single-tenant self-hosted deployment,
 * while retaining the upstream subdomain-based tenant routing for SaaS/dev.
 *
 * help.soverix.chat  -> customer portal (/help internally)
 * staff.soverix.chat -> agent workspace (/app internally)
 *
 * The two hosts intentionally keep separate host-only cookies.
 */
import { NextResponse, type NextRequest } from "next/server";
import { RESERVED_SUBDOMAINS } from "@openhelpdesk/config";
import { WORKSPACE_NOT_FOUND } from "@/lib/workspace-not-found";

const BASE_DOMAIN = (process.env.BASE_DOMAIN ?? "localhost:3000").toLowerCase();
const PORTAL_HOST = (process.env.PORTAL_HOST ?? "").toLowerCase();
const STAFF_HOST = (process.env.STAFF_HOST ?? "").toLowerCase();

type Surface = "portal" | "staff" | "legacy";

function resolveTenantSlug(host: string): string | null {
  const h = host.toLowerCase();
  if (h === BASE_DOMAIN) return process.env.DEFAULT_TENANT_SLUG ?? null;
  if (!h.endsWith(`.${BASE_DOMAIN}`)) return null;
  const slug = h.slice(0, -(BASE_DOMAIN.length + 1));
  if (!slug || slug.includes(".")) return null;
  if ((RESERVED_SUBDOMAINS as readonly string[]).includes(slug)) return null;
  return slug;
}

/** Soverix: languages the reader can pick on the portal, e.g. PORTAL_LOCALES=en,hu. */
const PORTAL_LOCALES = (process.env.PORTAL_LOCALES ?? "")
  .split(",")
  .map((code) => code.trim().toLowerCase())
  .filter(Boolean);

/**
 * `?lang=hu` on a portal page stores the choice in a cookie and drops the parameter,
 * so a link can be shared in a given language: /articles/create-account?lang=hu
 */
function languageRedirect(request: NextRequest): NextResponse | null {
  const lang = request.nextUrl.searchParams.get("lang")?.toLowerCase();
  if (request.method !== "GET" || !lang || !PORTAL_LOCALES.includes(lang)) return null;
  const url = request.nextUrl.clone();
  url.searchParams.delete("lang");
  const response = NextResponse.redirect(url, 307);
  response.headers.set("cache-control", "no-store");
  response.cookies.set("ohd_lang", lang, {
    path: "/",
    maxAge: 365 * 24 * 3600,
    sameSite: "lax",
    secure: (request.headers.get("x-forwarded-proto") ?? url.protocol).startsWith("https"),
  });
  return response;
}

function cleanLegacyPortalPath(pathname: string): string | null {
  if (pathname === "/help") return "/";
  if (pathname.startsWith("/help/")) return pathname.slice("/help".length);
  return null;
}

function staffInternalPath(pathname: string): string | null {
  if (pathname === "/") return "/app";
  const routes = [
    ["/tickets", "/app/tickets"],
    ["/contacts", "/app/contacts"],
    ["/organizations", "/app/organizations"],
    ["/reports", "/app/reports"],
    ["/kb", "/app/kb"],
    ["/settings", "/app/settings"],
  ] as const;
  for (const [publicPath, internalPath] of routes) {
    if (pathname === publicPath || pathname.startsWith(`${publicPath}/`)) {
      return `${internalPath}${pathname.slice(publicPath.length)}`;
    }
  }
  return null;
}

function staffPublicPath(pathname: string): string | null {
  if (pathname === "/app") return "/";
  const routes = [
    ["/app/tickets", "/tickets"],
    ["/app/contacts", "/contacts"],
    ["/app/organizations", "/organizations"],
    ["/app/reports", "/reports"],
    ["/app/kb", "/kb"],
    ["/app/settings", "/settings"],
  ] as const;
  for (const [internalPath, publicPath] of routes) {
    if (pathname === internalPath || pathname.startsWith(`${internalPath}/`)) {
      return `${publicPath}${pathname.slice(internalPath.length)}`;
    }
  }
  // Deliberately do not rewrite /app/desk: it is the service-desk module.
  // /desk remains the separate employee portal.
  return null;
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // These endpoints resolve tenants independently of the request host.
  if (pathname.startsWith("/api/ingress/") || pathname === "/api/health") {
    return NextResponse.next();
  }

  const hostHeader = request.headers.get("host") ?? "";
  const hostname = request.nextUrl.hostname.toLowerCase();
  let slug: string | null = null;
  let surface: Surface = "legacy";

  if (STAFF_HOST && (hostname === STAFF_HOST || hostHeader.toLowerCase() === STAFF_HOST)) {
    slug = process.env.DEFAULT_TENANT_SLUG ?? null;
    surface = "staff";
  } else if (PORTAL_HOST && (hostname === PORTAL_HOST || hostHeader.toLowerCase() === PORTAL_HOST)) {
    slug = process.env.DEFAULT_TENANT_SLUG ?? null;
    surface = "portal";
  } else {
    slug = resolveTenantSlug(hostHeader);
  }

  if (!slug) {
    const signupUrl = process.env.SIGNUP_URL;
    if (signupUrl) {
      return new NextResponse(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Workspace not found</title></head>` +
          `<body style="margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#F4F6F5;color:#11211C">` +
          `<div style="text-align:center;padding:24px;max-width:420px"><h1 style="font-size:22px;margin:0 0 10px">${WORKSPACE_NOT_FOUND.title}</h1>` +
          `<p style="font-size:14px;color:#51615B;margin:0 0 18px">${WORKSPACE_NOT_FOUND.body}</p>` +
          `<a href="${signupUrl}" style="display:inline-block;background:#0B5F46;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px">${WORKSPACE_NOT_FOUND.cta}</a></div></body></html>`,
        { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
      );
    }
    return new NextResponse(
      "Workspace not found. Check the address, or set DEFAULT_TENANT_SLUG when self-hosting.",
      { status: 404 },
    );
  }

  const headers = new Headers(request.headers);
  headers.set("x-tenant-slug", slug);

  if (surface === "portal") {
    // The agent workspace lives on STAFF_HOST only.
    if (STAFF_HOST && (pathname === "/app" || pathname.startsWith("/app/"))) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url, 307);
    }
    // Normalize old /help URLs so existing in-app links and old emails still
    // work, while the customer always sees clean public URLs.
    const legacyPath = cleanLegacyPortalPath(pathname);
    if (legacyPath !== null) {
      const url = request.nextUrl.clone();
      url.pathname = legacyPath;
      return NextResponse.redirect(url, 308);
    }

    const portalRoutes = [
      ["/login", "/help/login"],
      ["/auth", "/help/auth"],
      ["/articles", "/help/articles"],
      ["/categories", "/help/categories"],
      ["/requests", "/help/requests"],
      ["/organization", "/help/organization"],
      ["/search", "/help/search"],
    ] as const;
    let internalPath: string | null = pathname === "/" ? "/help" : null;
    for (const [publicPath, routePath] of portalRoutes) {
      if (pathname === publicPath || pathname.startsWith(`${publicPath}/`)) {
        internalPath = `${routePath}${pathname.slice(publicPath.length)}`;
        break;
      }
    }
    if (internalPath) {
      const redirect = languageRedirect(request);
      if (redirect) return redirect;
      headers.set("x-pathname", internalPath);
      const url = request.nextUrl.clone();
      url.pathname = internalPath;
      return NextResponse.rewrite(url, { request: { headers } });
    }
  }

  if (surface === "staff") {
    // Old internal links remain valid but are canonicalized to clean URLs.
    const publicPath = staffPublicPath(pathname);
    if (publicPath !== null) {
      const url = request.nextUrl.clone();
      url.pathname = publicPath;
      return NextResponse.redirect(url, 308);
    }

    const internalPath = staffInternalPath(pathname);
    if (internalPath) {
      headers.set("x-pathname", internalPath);
      const url = request.nextUrl.clone();
      url.pathname = internalPath;
      return NextResponse.rewrite(url, { request: { headers } });
    }
  }

  // Legacy subdomain-based installations keep their original behaviour.
  if (pathname === "/help" || pathname.startsWith("/help/")) {
    const redirect = languageRedirect(request);
    if (redirect) return redirect;
  }
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|assets/).*)"],
};
