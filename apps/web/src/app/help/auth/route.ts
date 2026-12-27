/** PT-07 — magic link landing: verifies the token, sets the session, redirects. */
import { NextResponse, type NextRequest } from "next/server";
import { contacts, db } from "@openhelpdesk/db";
import { and, eq } from "drizzle-orm";
import {
  PORTAL_COOKIE,
  getPortalTenant,
  sessionToken,
  verifyPortalToken,
} from "@/lib/portal-auth";
import { requestOrigin } from "@/lib/tenant";
import { getPortalSettings } from "@/lib/portal-config";

export async function GET(request: NextRequest) {
  const base = requestOrigin(request);
  // Portal turned off: a magic link still in circulation must not reopen
  // a session on a portal that has been switched off.
  if (!(await getPortalSettings()).portalEnabled) {
    return new NextResponse("Not found", { status: 404 });
  }
  const tenant = await getPortalTenant();
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "/requests";
  /*
   * Only known customer-portal destinations and the mobile handover are allowed.
   * Absolute/protocol-relative destinations remain rejected to prevent an
   * open redirect. Legacy /help destinations remain accepted for older emails.
   */
  const isPortalPage =
    /^\/(?:requests|articles|categories|organization|search)(?:[/?#]|$)/.test(to) ||
    /^\/help(?:[/?#]|$)/.test(to);
  const safeTo =
    isPortalPage || to.startsWith("/api/v1/portal/auth/handoff")
      ? to
      : "/requests";

  if (!tenant) return NextResponse.redirect(new URL("/help/login", base));
  const contactId = verifyPortalToken(tenant.id, token);
  if (!contactId) {
    return NextResponse.redirect(new URL("/help/login?error=expired", base));
  }
  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.tenantId, tenant.id), eq(contacts.id, contactId)));
  if (!contact || contact.blocked) {
    return NextResponse.redirect(new URL("/help/login?error=expired", base));
  }

  const response = NextResponse.redirect(new URL(safeTo, base));
  response.cookies.set(PORTAL_COOKIE, sessionToken(tenant.id, contact.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
  return response;
}
