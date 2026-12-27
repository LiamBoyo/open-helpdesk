import Link from "next/link";
import { portalLocales } from "@/i18n/portal-locale";
import { resolveLocale } from "@/i18n/locales";
import { soverixText, type SoverixTextKey } from "@/i18n/soverix";
import type { TranslationState } from "@/lib/kb-translations";

/** EN | HU tabs of the article editor. The first one is the original. */
export function KbLanguageTabs({
  articleId,
  baseLocale,
  active,
}: {
  articleId: string;
  baseLocale: string;
  active?: string;
}) {
  const locales = portalLocales(baseLocale);
  if (locales.length < 2) return null;
  return (
    <nav className="flex items-center gap-1">
      {locales.map((code, i) => {
        const selected = active ? active === code : i === 0;
        return (
          <Link
            key={code}
            href={i === 0 ? `/app/kb/${articleId}` : `/app/kb/${articleId}/${code}`}
            aria-current={selected ? "page" : undefined}
            className="rounded-md border px-2.5 font-medium"
            style={{
              height: 28,
              lineHeight: "26px",
              fontSize: 12,
              borderColor: selected ? "var(--acc)" : "var(--line)",
              background: selected ? "var(--acc-t)" : "var(--bg)",
              color: selected ? "var(--acc)" : "var(--ink-2)",
            }}
          >
            {resolveLocale(code).nativeName}
          </Link>
        );
      })}
    </nav>
  );
}

export const STATE_TEXT: Record<TranslationState, SoverixTextKey> = {
  draft: "statusDraft",
  published: "statusPublished",
  changes: "statusChanges",
  outdated: "statusOutdated",
};

export const STATE_COLOR: Record<TranslationState | "none", [string, string]> = {
  none: ["var(--sunk)", "var(--ink-3)"],
  draft: ["var(--sunk)", "var(--ink-3)"],
  published: ["var(--ok-t)", "var(--ok)"],
  changes: ["var(--wait-t)", "var(--wait)"],
  outdated: ["var(--wait-t)", "var(--wait)"],
};

/** One pill per extra language in the article list: green = published, amber = to review. */
export function TranslationPills({
  baseLocale,
  uiLocale,
  states,
}: {
  baseLocale: string;
  uiLocale: string;
  states: Partial<Record<string, TranslationState>> | undefined;
}) {
  return portalLocales(baseLocale)
    .slice(1)
    .map((code) => {
      const state = states?.[code];
      const [background, color] = STATE_COLOR[state ?? "none"];
      const label = soverixText(uiLocale, state ? STATE_TEXT[state] : "statusNone");
      return (
        <span
          key={code}
          title={`${resolveLocale(code).nativeName}: ${label}`}
          style={{
            padding: "3px 8px",
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            background,
            color,
            opacity: state ? 1 : 0.55,
          }}
        >
          {code.toUpperCase()}
          <span className="sr-only">: {label}</span>
        </span>
      );
    });
}
