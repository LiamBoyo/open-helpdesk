import Link from "next/link";
import { PageHeader, PageShell, card } from "@/components/v2-page";
import { resolveLocale } from "@/i18n/locales";
import { getT } from "@/i18n/server";
import { soverixText, type SoverixTextKey } from "@/i18n/soverix";
import { feedbackOverview } from "@/lib/kb-feedback";
import { isManager, requireAgent } from "@/lib/session";
import { deleteNote } from "./actions";

/** Soverix: what readers thought of the articles, per language, with their notes. */
export default async function KbFeedbackPage() {
  const { tenant, agent } = await requireAgent();
  const t = await getT();
  const s = (key: SoverixTextKey) => soverixText(t.locale.code, key);
  const canManage = isManager(agent.role);
  const articles = await feedbackOverview(tenant.id);
  const score = (up: number, down: number) => (
    <span className="tabular-nums whitespace-nowrap" style={{ fontSize: 13, fontWeight: 600 }}>
      <span title={s("helpful")} style={{ color: "var(--ok)" }}>
        👍 {t.fmt.number(up)}
      </span>
      <span title={s("notHelpful")} style={{ color: "var(--dang)", marginLeft: 12 }}>
        👎 {t.fmt.number(down)}
      </span>
    </span>
  );

  return (
    <PageShell>
      <Link href="/app/kb" style={{ fontSize: 13, color: "var(--ink-2)" }}>
        ← {s("back")}
      </Link>
      <PageHeader title={s("feedback")} subtitle={s("feedbackSubtitle")} />
      {articles.length === 0 && (
        <p style={{ fontSize: 13, color: "var(--ink-3)" }}>{s("noFeedback")}</p>
      )}
      {articles.map((a) => (
        <section
          key={a.id}
          style={{ ...card, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="min-w-0 flex-1" style={{ fontSize: 15, fontWeight: 600 }}>
              {canManage ? <Link href={`/app/kb/${a.id}`}>{a.title}</Link> : a.title}
            </h2>
            <span className="tabular-nums" style={{ fontSize: 12, color: "var(--ink-3)" }}>
              {t("app.shell.paletteArticleViews", { count: a.views })}
            </span>
            {score(a.up, a.down)}
          </div>
          <ul className="flex flex-wrap gap-x-7 gap-y-1">
            {a.languages.map((l) => (
              <li key={l.locale} style={{ fontSize: 13, color: "var(--ink-2)" }}>
                {resolveLocale(l.locale).nativeName}: {score(l.up, l.down)}
              </li>
            ))}
            {a.earlier.up + a.earlier.down > 0 && (
              <li style={{ fontSize: 13, color: "var(--ink-3)" }}>
                {s("earlierVotes")}: {score(a.earlier.up, a.earlier.down)}
              </li>
            )}
          </ul>
          {a.notes.map((n) => (
            <div
              key={n.id}
              className="flex items-start gap-3"
              style={{ background: "var(--sunk)", borderRadius: 9, padding: "10px 12px" }}
            >
              <div className="min-w-0 flex-1">
                <p
                  lang={n.locale}
                  style={{ fontSize: 13.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {n.comment}
                </p>
                <p style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 3 }}>
                  {resolveLocale(n.locale).nativeName} · {t.fmt.relative(n.updatedAt)}
                </p>
              </div>
              {canManage && (
                <form action={deleteNote}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" style={{ fontSize: 12, color: "var(--dang)" }}>
                    {s("deleteNote")}
                  </button>
                </form>
              )}
            </div>
          ))}
        </section>
      ))}
    </PageShell>
  );
}
