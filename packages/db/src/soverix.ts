/**
 * Soverix tables (created by packages/db/soverix/*.sql).
 *
 * Not exported from ./schema: drizzle-kit reads that folder, and would write these
 * tables into the upstream migrations.
 */
import { index, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { app, kbArticles, kbCategories, tenants } from "./schema/app";

export const kbArticleTranslations = app.table(
  "kb_article_translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => kbArticles.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    /** Published version, null until the first publication. */
    title: text("title"),
    bodyHtml: text("body_html"),
    /** Work in progress, null when nothing differs from the published version. */
    draftTitle: text("draft_title"),
    draftBodyHtml: text("draft_body_html"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("kb_article_translations_article_locale").on(t.articleId, t.locale),
    index("kb_article_translations_tenant_locale").on(t.tenantId, t.locale),
  ],
);

export const kbCategoryTranslations = app.table(
  "kb_category_translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => kbCategories.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("kb_category_translations_category_locale").on(t.categoryId, t.locale),
    index("kb_category_translations_tenant_locale").on(t.tenantId, t.locale),
  ],
);
