"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  db,
  kbArticles,
  kbArticleTranslations,
  kbCategories,
  kbCategoryTranslations,
  tenants,
} from "@openhelpdesk/db";
import { and, eq } from "drizzle-orm";
import { portalLocales } from "@/i18n/portal-locale";
import { requireManager } from "@/lib/session";

/** Soverix: translations are public content, so the same roles write them (AG-10). */

const text = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** A language that can hold a translation: offered on the portal, and not the original. */
function isTranslation(tenantLocale: string, locale: string): boolean {
  return portalLocales(tenantLocale).slice(1).some((code) => code === locale);
}

export async function saveArticleTranslation(formData: FormData) {
  const { tenant } = await requireManager();
  const articleId = text(formData, "articleId");
  const locale = text(formData, "locale");
  const title = text(formData, "title");
  const body = text(formData, "body");
  const publish = formData.get("intent") === "publish";
  if (!isTranslation(tenant.locale, locale)) return;
  const [article] = await db
    .select({ id: kbArticles.id })
    .from(kbArticles)
    .where(and(eq(kbArticles.tenantId, tenant.id), eq(kbArticles.id, articleId)));
  if (!article) return;
  const page = `/app/kb/${articleId}/${locale}`;
  if (!title || !body) redirect(`${page}?error=empty`);

  const now = new Date();
  const values = publish
    ? {
        title,
        bodyHtml: body,
        draftTitle: null,
        draftBodyHtml: null,
        publishedAt: now,
        updatedAt: now,
      }
    : { draftTitle: title, draftBodyHtml: body, updatedAt: now };
  await db
    .insert(kbArticleTranslations)
    .values({ tenantId: tenant.id, articleId, locale, ...values })
    .onConflictDoUpdate({
      target: [kbArticleTranslations.articleId, kbArticleTranslations.locale],
      set: values,
    });
  revalidatePath("/app/kb");
  redirect(page);
}

export async function deleteArticleTranslation(formData: FormData) {
  const { tenant } = await requireManager();
  const articleId = text(formData, "articleId");
  await db
    .delete(kbArticleTranslations)
    .where(
      and(
        eq(kbArticleTranslations.tenantId, tenant.id),
        eq(kbArticleTranslations.articleId, articleId),
        eq(kbArticleTranslations.locale, text(formData, "locale")),
      ),
    );
  revalidatePath("/app/kb");
  redirect(`/app/kb/${articleId}`);
}

/** Name, description and icon of a category, and its name and description per language. */
export async function saveCategoryTexts(formData: FormData) {
  const { tenant } = await requireManager();
  const categoryId = text(formData, "categoryId");
  const name = text(formData, "name");
  if (!name) return;
  const updated = await db
    .update(kbCategories)
    .set({
      name,
      description: text(formData, "description") || null,
      position: Math.min(999, Math.max(0, Math.trunc(Number(text(formData, "position"))) || 0)),
      icon: [...text(formData, "icon")].slice(0, 4).join("") || null,
    })
    .where(and(eq(kbCategories.tenantId, tenant.id), eq(kbCategories.id, categoryId)))
    .returning({ id: kbCategories.id });
  if (updated.length === 0) return;

  for (const locale of portalLocales(tenant.locale).slice(1)) {
    const translated = text(formData, `name:${locale}`);
    if (!translated) {
      await db
        .delete(kbCategoryTranslations)
        .where(
          and(
            eq(kbCategoryTranslations.tenantId, tenant.id),
            eq(kbCategoryTranslations.categoryId, categoryId),
            eq(kbCategoryTranslations.locale, locale),
          ),
        );
      continue;
    }
    const values = {
      name: translated,
      description: text(formData, `description:${locale}`) || null,
      updatedAt: new Date(),
    };
    await db
      .insert(kbCategoryTranslations)
      .values({ tenantId: tenant.id, categoryId, locale, ...values })
      .onConflictDoUpdate({
        target: [kbCategoryTranslations.categoryId, kbCategoryTranslations.locale],
        set: values,
      });
  }
  revalidatePath("/app/kb");
  redirect(`/app/kb/translations?saved=${categoryId}#${categoryId}`);
}

export async function saveWelcomeTexts(formData: FormData) {
  const { tenant } = await requireManager();
  const config = (tenant.portalConfig ?? {}) as Record<string, unknown>;
  const welcomeTexts: Record<string, string> = {
    ...((config.welcomeTexts as Record<string, string> | undefined) ?? {}),
  };
  for (const locale of portalLocales(tenant.locale).slice(1)) {
    const value = text(formData, `welcome:${locale}`).slice(0, 200);
    if (value) welcomeTexts[locale] = value;
    else delete welcomeTexts[locale];
  }
  await db
    .update(tenants)
    .set({ portalConfig: { ...config, welcomeTexts } })
    .where(eq(tenants.id, tenant.id));
  redirect("/app/kb/translations?saved=welcome");
}
