/**
 * Soverix: the public knowledge base in the reader's language.
 *
 * Same functions as in ./portal-data, with the published translation laid over the
 * original. The portal pages import from here instead of there, and ./portal-data
 * stays as upstream ships it. In the workspace's own language nothing is queried.
 *
 * An article is visible when its original is: the translation of an unpublished
 * article never shows.
 */
import {
  db,
  kbArticles,
  kbArticleTranslations,
  kbCategories,
  kbCategoryTranslations,
} from "@openhelpdesk/db";
import { and, eq, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getPortalLocale } from "@/i18n/portal-locale";
import { resolveLocale, type LocaleCode } from "@/i18n/locales";
import { getTenantFromHeaders } from "@/lib/tenant";
import * as base from "@/lib/portal-data";

/** The reader's language when it differs from the workspace's, null otherwise. */
async function translatedLocale(): Promise<LocaleCode | null> {
  const tenant = await getTenantFromHeaders();
  const locale = await getPortalLocale(tenant?.locale);
  return locale && locale !== resolveLocale(tenant?.locale).code ? locale : null;
}

async function categoryTexts(tenantId: string, locale: LocaleCode) {
  const rows = await db
    .select()
    .from(kbCategoryTranslations)
    .where(
      and(eq(kbCategoryTranslations.tenantId, tenantId), eq(kbCategoryTranslations.locale, locale)),
    );
  return new Map(rows.map((r) => [r.categoryId, r]));
}

type CategoryLike = { id: string; name: string; description: string | null };

function withText<T extends CategoryLike>(
  category: T,
  texts: Awaited<ReturnType<typeof categoryTexts>>,
): T {
  const text = texts.get(category.id);
  return text
    ? { ...category, name: text.name, description: text.description ?? category.description }
    : category;
}

/** Published translations of these articles, by slug. */
async function articleTexts(tenantId: string, locale: LocaleCode, slugs: string[]) {
  if (slugs.length === 0) return new Map<string, ArticleText>();
  const rows = await db
    .select({
      slug: kbArticles.slug,
      title: kbArticleTranslations.title,
      bodyHtml: kbArticleTranslations.bodyHtml,
      updatedAt: kbArticleTranslations.publishedAt,
    })
    .from(kbArticleTranslations)
    .innerJoin(kbArticles, eq(kbArticles.id, kbArticleTranslations.articleId))
    .where(
      and(
        eq(kbArticleTranslations.tenantId, tenantId),
        eq(kbArticleTranslations.locale, locale),
        isNotNull(kbArticleTranslations.publishedAt),
        inArray(kbArticles.slug, slugs),
      ),
    );
  return new Map(rows.map((r) => [r.slug, r as ArticleText]));
}
type ArticleText = { slug: string; title: string; bodyHtml: string; updatedAt: Date };

export async function listPublishedCategories(tenantId: string) {
  const categories = await base.listPublishedCategories(tenantId);
  const locale = await translatedLocale();
  if (!locale) return categories;
  const texts = await categoryTexts(tenantId, locale);
  return categories.map((c) => withText(c, texts));
}

export async function getCategoryWithSections(tenantId: string, slug: string) {
  const data = await base.getCategoryWithSections(tenantId, slug);
  const locale = await translatedLocale();
  if (!data || !locale) return data;
  const all = [...data.directArticles, ...data.sections.flatMap((s) => s.articles)];
  const [texts, articles] = await Promise.all([
    categoryTexts(tenantId, locale),
    articleTexts(tenantId, locale, all.map((a) => a.slug)),
  ]);
  const localize = (list: typeof data.directArticles) =>
    list
      .map((a) => {
        const text = articles.get(a.slug);
        return text ? { ...a, title: text.title, bodyHtml: text.bodyHtml } : a;
      })
      .sort((a, b) => a.title.localeCompare(b.title, locale));
  return {
    category: withText(data.category, texts),
    sections: data.sections.map((s) => ({ ...withText(s, texts), articles: localize(s.articles) })),
    directArticles: localize(data.directArticles),
    allCategories: data.allCategories.map((c) => withText(c, texts)),
  };
}

export async function getPublishedArticle(tenantId: string, slug: string) {
  const data = await base.getPublishedArticle(tenantId, slug);
  if (!data) return null;
  const locale = await translatedLocale();
  if (!locale) return { ...data, fallbackLocale: null, originalTitle: data.article.title };
  const [texts, articles] = await Promise.all([
    categoryTexts(tenantId, locale),
    articleTexts(tenantId, locale, [slug, ...data.related.map((r) => r.slug)]),
  ]);
  const text = articles.get(slug);
  const tenant = await getTenantFromHeaders();
  return {
    article: text
      ? { ...data.article, title: text.title, bodyHtml: text.bodyHtml, updatedAt: text.updatedAt }
      : data.article,
    related: data.related.map((r) => ({ ...r, title: articles.get(r.slug)?.title ?? r.title })),
    section: data.section && withText(data.section, texts),
    root: data.root && withText(data.root, texts),
    originalTitle: data.article.title,
    /** Language actually shown when the reader's own is missing. */
    fallbackLocale: text ? null : resolveLocale(tenant?.locale).code,
  };
}

export async function popularArticles(tenantId: string, limit = 5) {
  const articles = await base.popularArticles(tenantId, limit);
  const locale = await translatedLocale();
  if (!locale) return articles;
  const texts = await articleTexts(tenantId, locale, articles.map((a) => a.slug));
  return articles.map((a) => ({ ...a, title: texts.get(a.slug)?.title ?? a.title }));
}

const ACCENTS = "áàâäãåéèêëíìîïóòôöőõúùûüűçñ";
const PLAIN = "aaaaaaeeeeiiiioooooouuuuucn";

/** Lower case, without accents: "fiok" has to find "fiók". */
export function fold(text: string): string {
  return [...text.toLowerCase()]
    .map((c) => {
      const i = ACCENTS.indexOf(c);
      return i < 0 ? c : PLAIN[i];
    })
    .join("");
}

/**
 * Search in the reader's language. An article is looked up in the version the reader
 * will open: the translation if it is published, the original otherwise.
 */
export async function searchArticles(tenantId: string, q: string, limit = 8) {
  const locale = await translatedLocale();
  if (!locale) return base.searchArticles(tenantId, q, limit);
  const terms = fold(q).split(/\s+/).filter((t) => t.length >= 2).slice(0, 6);
  if (terms.length === 0) return [];

  const tr = kbArticleTranslations;
  const parent = alias(kbCategories, "parent");
  const title = sql<string>`coalesce(${tr.title}, ${kbArticles.title})`;
  const body = sql<string>`coalesce(${tr.bodyHtml}, ${kbArticles.bodyHtml}, '')`;
  const contains = (column: SQL, term: string) =>
    sql`strpos(translate(lower(${column}), ${ACCENTS}, ${PLAIN}), ${term}) > 0`;
  const inTitle = and(...terms.map((term) => contains(title, term)));

  const rows = await db
    .select({
      title,
      slug: kbArticles.slug,
      categoryId: kbCategories.id,
      categoryName: kbCategories.name,
      parentId: parent.id,
      parentName: parent.name,
    })
    .from(kbArticles)
    .leftJoin(tr, and(eq(tr.articleId, kbArticles.id), eq(tr.locale, locale), isNotNull(tr.publishedAt)))
    .leftJoin(kbCategories, eq(kbCategories.id, kbArticles.categoryId))
    .leftJoin(parent, eq(parent.id, kbCategories.parentId))
    .where(
      and(
        eq(kbArticles.tenantId, tenantId),
        eq(kbArticles.status, "published"),
        ...terms.map((term) => or(contains(title, term), contains(body, term))),
      ),
    )
    // Title matches first, then translated articles.
    .orderBy(sql`(${inTitle}) desc`, sql`(${tr.id} is null)`, title)
    .limit(limit);

  const texts = await categoryTexts(tenantId, locale);
  return rows.map((r) => {
    const id = r.parentId ?? r.categoryId;
    return {
      title: r.title,
      slug: r.slug,
      category: (id && texts.get(id)?.name) ?? r.parentName ?? r.categoryName ?? null,
    };
  });
}

/** The welcome text of the portal in this language, undefined for the default one. */
export function portalWelcomeText(
  tenant: { locale: string; portalConfig: unknown },
  locale: string,
): string | undefined {
  const config = (tenant.portalConfig ?? {}) as {
    welcomeText?: string;
    welcomeTexts?: Record<string, string>;
  };
  const text =
    locale === resolveLocale(tenant.locale).code
      ? config.welcomeText
      : config.welcomeTexts?.[locale];
  return text?.trim() || undefined;
}

/* ---------- Agent side ---------- */

export type TranslationState = "draft" | "published" | "changes" | "outdated";

export function translationState(
  translation: { publishedAt: Date | null; draftBodyHtml: string | null; updatedAt: Date },
  originalUpdatedAt: Date,
): TranslationState {
  if (!translation.publishedAt) return "draft";
  if (translation.draftBodyHtml !== null) return "changes";
  return originalUpdatedAt > translation.updatedAt ? "outdated" : "published";
}

/** article id → language → state. An absent language is not translated. */
export async function articleTranslationStates(tenantId: string, articleIds: string[]) {
  const states = new Map<string, Partial<Record<string, TranslationState>>>();
  if (articleIds.length === 0) return states;
  const rows = await db
    .select({
      articleId: kbArticleTranslations.articleId,
      locale: kbArticleTranslations.locale,
      publishedAt: kbArticleTranslations.publishedAt,
      draftBodyHtml: kbArticleTranslations.draftBodyHtml,
      updatedAt: kbArticleTranslations.updatedAt,
      originalUpdatedAt: kbArticles.updatedAt,
    })
    .from(kbArticleTranslations)
    .innerJoin(kbArticles, eq(kbArticles.id, kbArticleTranslations.articleId))
    .where(
      and(
        eq(kbArticleTranslations.tenantId, tenantId),
        inArray(kbArticleTranslations.articleId, articleIds),
      ),
    );
  for (const row of rows) {
    const entry = states.get(row.articleId) ?? {};
    entry[row.locale] = translationState(row, row.originalUpdatedAt);
    states.set(row.articleId, entry);
  }
  return states;
}
