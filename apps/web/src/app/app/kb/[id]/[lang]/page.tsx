import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db, kbArticles, kbArticleTranslations } from "@openhelpdesk/db";
import { and, eq } from "drizzle-orm";
import {
  KbLanguageTabs,
  STATE_COLOR,
  STATE_TEXT,
} from "@/components/soverix/kb-language-tabs";
import { portalLocales } from "@/i18n/portal-locale";
import { getT } from "@/i18n/server";
import { soverixText, type SoverixTextKey } from "@/i18n/soverix";
import { translationState } from "@/lib/kb-translations";
import { isManager, requireAgent } from "@/lib/session";
import { deleteArticleTranslation, saveArticleTranslation } from "../../translations/actions";
import { ArticleEditor } from "../editor";

/** Soverix: the translation of an article, in the same editor as the original. */
export default async function KbTranslationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; lang: string }>;
  searchParams: Promise<{ copy?: string; error?: string }>;
}) {
  const { tenant, agent } = await requireAgent();
  if (!isManager(agent.role)) redirect("/app/kb");
  const { id, lang } = await params;
  const { copy, error } = await searchParams;
  if (!portalLocales(tenant.locale).slice(1).some((code) => code === lang)) notFound();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getT();
  const s = (key: SoverixTextKey) => soverixText(t.locale.code, key);

  const [article] = await db
    .select()
    .from(kbArticles)
    .where(and(eq(kbArticles.tenantId, tenant.id), eq(kbArticles.id, id)));
  if (!article) notFound();
  const [translation] = await db
    .select()
    .from(kbArticleTranslations)
    .where(
      and(
        eq(kbArticleTranslations.tenantId, tenant.id),
        eq(kbArticleTranslations.articleId, id),
        eq(kbArticleTranslations.locale, lang),
      ),
    );

  const fromOriginal = !translation && copy === "1";
  const title =
    translation?.draftTitle ?? translation?.title ?? (fromOriginal ? article.title : "");
  const body =
    translation?.draftBodyHtml ?? translation?.bodyHtml ?? (fromOriginal ? (article.bodyHtml ?? "") : "");
  const state = translation ? translationState(translation, article.updatedAt) : null;
  const [stateBg, stateInk] = STATE_COLOR[state ?? "none"];
  const notice = { fontSize: 12.5, padding: "9px 32px" } as const;

  return (
    <form action={saveArticleTranslation} className="flex h-full flex-col overflow-hidden">
      <input type="hidden" name="articleId" value={article.id} />
      <input type="hidden" name="locale" value={lang} />
      <div
        className="flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-2"
        style={{ minHeight: 44, background: "var(--panel)", borderColor: "var(--line)" }}
      >
        <Link
          href={`/app/kb${article.categoryId ? `?cat=${article.categoryId}` : ""}`}
          className="flex items-center justify-center rounded-md border"
          style={{ width: 26, height: 26, borderColor: "var(--line)", color: "var(--ink-2)", fontSize: 13 }}
          title={t("app.kb.backToList")}
        >
          ←
        </Link>
        <KbLanguageTabs articleId={article.id} baseLocale={tenant.locale} active={lang} />
        <span
          className="rounded-full px-2 py-0.5 font-medium"
          style={{ fontSize: 11.5, background: stateBg, color: stateInk }}
        >
          {s(state ? STATE_TEXT[state] : "statusNone")}
        </span>
        <span className="flex-1" />
        {translation ? (
          <button
            formAction={deleteArticleTranslation}
            formNoValidate
            className="rounded-md border px-2.5 text-[12px] font-medium"
            style={{ height: 28, borderColor: "var(--dang)", color: "var(--dang)" }}
          >
            {s("remove")}
          </button>
        ) : (
          !fromOriginal && (
            <Link
              href={`/app/kb/${article.id}/${lang}?copy=1`}
              style={{ fontSize: 12.5, color: "var(--acc)", fontWeight: 500 }}
            >
              {s("copyOriginal")}
            </Link>
          )
        )}
        <button
          type="submit"
          name="intent"
          value="draft"
          className="rounded-md border px-3 font-medium"
          style={{ height: 28, borderColor: "var(--line)", background: "var(--bg)", fontSize: 12.5 }}
        >
          {s("saveDraft")}
        </button>
        <button
          type="submit"
          name="intent"
          value="publish"
          className="rounded-md px-3 font-semibold"
          style={{ height: 28, background: "var(--acc)", color: "var(--on-brand)", fontSize: 12.5 }}
        >
          {s("publish")}
        </button>
      </div>
      {error === "empty" && (
        <p role="alert" style={{ ...notice, background: "var(--dang-t)", color: "var(--dang)" }}>
          {s("titleMissing")}
        </p>
      )}
      {article.status !== "published" && (
        <p style={{ ...notice, background: "var(--wait-t)", color: "var(--wait)" }}>{s("baseDraft")}</p>
      )}
      <p style={{ ...notice, color: "var(--ink-3)", borderBottom: "1px solid var(--line-2)" }}>
        {s("original")}: <strong>{article.title}</strong>
      </p>
      <ArticleEditor
        key={`${lang}-${fromOriginal}`}
        defaultTitle={title}
        defaultBody={body}
      />
    </form>
  );
}
