"use client";

import { useT } from "@/i18n/client";
import { resolveLocale, type LocaleCode } from "@/i18n/locales";
import { soverixText } from "@/i18n/soverix";

/**
 * Language choice of the portal. Plain links to `?lang=…` (handled in middleware.ts):
 * they work without JavaScript, and a full page load is needed anyway, since the whole
 * dictionary changes. The click handler only keeps the other parameters, such as ?q=.
 */
export function LanguageSwitch({ current, locales }: { current: string; locales: LocaleCode[] }) {
  const t = useT();
  if (locales.length < 2) return null;
  return (
    <nav
      aria-label={soverixText(t.locale.code, "language")}
      className="flex flex-none items-center gap-0.5 rounded-full border p-[3px]"
      style={{ borderColor: "var(--line)" }}
    >
      {locales.map((code) => {
        const active = code === current;
        return (
          <a
            key={code}
            href={`?lang=${code}`}
            hrefLang={code}
            lang={code}
            title={resolveLocale(code).nativeName}
            aria-label={resolveLocale(code).nativeName}
            aria-current={active ? "true" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              const url = new URL(window.location.href);
              url.searchParams.set("lang", code);
              url.hash = "";
              window.location.assign(url);
            }}
            className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold hover:no-underline"
            style={
              active
                ? { background: "var(--acc-t)", color: "var(--acc)" }
                : { color: "var(--ink-3)" }
            }
          >
            {code.toUpperCase()}
          </a>
        );
      })}
    </nav>
  );
}
