import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, kbCategories, kbCategoryTranslations } from "@openhelpdesk/db";
import { asc, eq } from "drizzle-orm";
import { PageHeader, PageShell, card, primaryAction } from "@/components/v2-page";
import { resolveLocale } from "@/i18n/locales";
import { portalLocales } from "@/i18n/portal-locale";
import { getT } from "@/i18n/server";
import { soverixText, type SoverixTextKey } from "@/i18n/soverix";
import { isManager, requireAgent } from "@/lib/session";
import { saveCategoryTexts, saveWelcomeTexts } from "./actions";

const input: CSSProperties = {
  width: "100%",
  minHeight: 34,
  padding: "6px 10px",
  borderRadius: 9,
  border: "1px solid var(--line)",
  background: "var(--bg)",
  color: "var(--ink)",
  fontSize: 13,
};
const label: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  fontSize: 12,
  color: "var(--ink-2)",
};
const column: CSSProperties = { display: "flex", flexDirection: "column", gap: 10, minWidth: 0 };
const box: CSSProperties = {
  ...card,
  padding: 18,
  display: "flex",
  flexDirection: "column",
  gap: 14,
};

/**
 * Soverix: category texts and the welcome text, one column per language. Upstream can
 * only rename a category; its description and icon had no screen at all.
 */
export default async function KbTextsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { tenant, agent } = await requireAgent();
  if (!isManager(agent.role)) redirect("/app/kb");
  const t = await getT();
  const { saved } = await searchParams;
  const s = (key: SoverixTextKey) => soverixText(t.locale.code, key);
  const [baseLocale, ...extra] = portalLocales(tenant.locale);

  const [categories, translations] = await Promise.all([
    db
      .select()
      .from(kbCategories)
      .where(eq(kbCategories.tenantId, tenant.id))
      .orderBy(asc(kbCategories.position), asc(kbCategories.name)),
    db.select().from(kbCategoryTranslations).where(eq(kbCategoryTranslations.tenantId, tenant.id)),
  ]);
  const textOf = (categoryId: string, locale: string) =>
    translations.find((r) => r.categoryId === categoryId && r.locale === locale);
  // Sections right after their category.
  const ordered = categories
    .filter((c) => !c.parentId)
    .flatMap((c) => [c, ...categories.filter((k) => k.parentId === c.id)]);
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));
  const welcomeTexts =
    (tenant.portalConfig as { welcomeTexts?: Record<string, string> } | null)?.welcomeTexts ?? {};
  const columns = "grid gap-5 md:grid-cols-2";
  const heading = (code: string) => (
    <p style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink)" }}>
      {resolveLocale(code).nativeName}
      {code === baseLocale && ` (${s("original")})`}
    </p>
  );
  const footer = (id: string) => (
    <div className="flex items-center gap-3">
      <button type="submit" style={primaryAction}>
        {s("save")}
      </button>
      {saved === id && (
        <span role="status" style={{ fontSize: 13, color: "var(--ok)" }}>
          {s("saved")}
        </span>
      )}
    </div>
  );

  return (
    <PageShell>
      <Link href="/app/kb" style={{ fontSize: 13, color: "var(--ink-2)" }}>
        ← {s("back")}
      </Link>
      <PageHeader title={s("textsTitle")} subtitle={s("textsSubtitle")} />

      {extra.length > 0 && (
        <form action={saveWelcomeTexts} style={box}>
          <h2 style={{ fontSize: 15, fontWeight: 600 }}>{s("welcomeTitle")}</h2>
          <p style={{ fontSize: 12.5, color: "var(--ink-3)" }}>
            {s("welcomeHint")} {s("welcomeBase")}
          </p>
          {extra.map((code) => (
            <label key={code} style={label}>
              {resolveLocale(code).nativeName}
              <textarea
                name={`welcome:${code}`}
                rows={2}
                maxLength={200}
                lang={code}
                defaultValue={welcomeTexts[code] ?? ""}
                style={input}
              />
            </label>
          ))}
          {footer("welcome")}
        </form>
      )}

      {ordered.length === 0 && (
        <p style={{ fontSize: 13, color: "var(--ink-3)" }}>{s("noCategories")}</p>
      )}
      {ordered.map((c) => (
        <form key={c.id} id={c.id} action={saveCategoryTexts} style={box}>
          <input type="hidden" name="categoryId" value={c.id} />
          <h2 style={{ fontSize: 15, fontWeight: 600 }}>
            {c.parentId ? `${nameOf.get(c.parentId)} / ${c.name}` : c.name}
          </h2>
          <div className={columns}>
            <div style={column}>
              {heading(baseLocale!)}
              <label style={label}>
                {s("name")}
                <input name="name" required defaultValue={c.name} style={input} />
              </label>
              <label style={label}>
                {s("description")}
                <textarea
                  name="description"
                  rows={2}
                  defaultValue={c.description ?? ""}
                  style={input}
                />
              </label>
              <div className="flex gap-5">
                <label style={label}>
                  {s("icon")}
                  <input name="icon" defaultValue={c.icon ?? ""} style={{ ...input, width: 80 }} />
                </label>
                <label style={label}>
                  {s("position")}
                  <input
                    name="position"
                    type="number"
                    min={0}
                    max={999}
                    defaultValue={c.position}
                    style={{ ...input, width: 80 }}
                  />
                </label>
              </div>
            </div>
            {extra.map((code) => {
              const current = textOf(c.id, code);
              return (
                <div key={code} style={column}>
                  {heading(code)}
                  <label style={label}>
                    {s("name")}
                    <input
                      name={`name:${code}`}
                      lang={code}
                      defaultValue={current?.name ?? ""}
                      style={input}
                    />
                  </label>
                  <label style={label}>
                    {s("description")}
                    <textarea
                      name={`description:${code}`}
                      rows={2}
                      lang={code}
                      defaultValue={current?.description ?? ""}
                      style={input}
                    />
                  </label>
                  <p style={{ fontSize: 12, color: "var(--ink-3)" }}>{s("translationHint")}</p>
                </div>
              );
            })}
          </div>
          {footer(c.id)}
        </form>
      ))}
    </PageShell>
  );
}
