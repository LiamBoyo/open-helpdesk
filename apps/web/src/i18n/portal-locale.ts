import { cache } from "react";
import { cookies, headers } from "next/headers";
import { isLocaleCode, resolveLocale, type LocaleCode } from "./locales";

/**
 * Soverix: language of the customer portal, picked by the reader.
 *
 * Upstream has one language per workspace. PORTAL_LOCALES (e.g. "en,hu") opens the
 * portal, and only the portal, to several. The workspace's own language stays the
 * source: articles are written in it, and it is what a missing translation falls back
 * to. Without the variable nothing changes.
 *
 * Order: the cookie (set by ?lang=, see middleware.ts), then the browser, then the
 * workspace's language.
 */
export const LANGUAGE_COOKIE = "ohd_lang";

/** Languages on offer, the workspace's own first. A single entry means: no choice. */
export function portalLocales(tenantLocale: string | null | undefined): LocaleCode[] {
  const base = resolveLocale(tenantLocale).code;
  const extra = (process.env.PORTAL_LOCALES ?? "")
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter(isLocaleCode);
  return [...new Set([base, ...extra])];
}

/** Best match of an Accept-Language header among `available`, or null. */
export function matchAcceptLanguage(
  header: string | null,
  available: readonly LocaleCode[],
): LocaleCode | null {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { code: tag.toLowerCase().split("-")[0], weight: Number.isNaN(weight) ? 0 : weight };
    })
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  for (const { code } of wanted) {
    const match = available.find((locale) => locale === code);
    if (match) return match;
  }
  return null;
}

/** The reader's language on a portal page, null anywhere else. */
export const getPortalLocale = cache(
  async (tenantLocale: string | null | undefined): Promise<LocaleCode | null> => {
    const available = portalLocales(tenantLocale);
    if (available.length < 2) return null;
    const h = await headers();
    const path = h.get("x-pathname") ?? "";
    const isPortal = path === "/help" || path.startsWith("/help/") || path.startsWith("/api/portal/");
    if (!isPortal) return null;
    const chosen = (await cookies()).get(LANGUAGE_COOKIE)?.value;
    return (
      available.find((locale) => locale === chosen) ??
      matchAcceptLanguage(h.get("accept-language"), available) ??
      available[0]!
    );
  },
);
