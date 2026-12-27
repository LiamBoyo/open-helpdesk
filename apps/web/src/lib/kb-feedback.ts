/**
 * Soverix: "Was this article helpful?", one vote per reader, article and language.
 *
 * The reader is a random cookie value set at the first vote. The counters on
 * kb_articles (list, API) are kept in step, so upstream code keeps working.
 */
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db, kbArticles, kbFeedback } from "@openhelpdesk/db";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { getT } from "@/i18n/server";
import { getPublishedArticle } from "@/lib/kb-translations";
import { getPortalContact } from "@/lib/portal-auth";
import { canReadKb } from "@/lib/portal-config";
import { rateLimit } from "@/lib/api";

const VOTER_COOKIE = "ohd_voter";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const COMMENT_MAX = 500;

async function voterId(): Promise<string | null> {
  const value = (await cookies()).get(VOTER_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

/** The article as this reader sees it, or null when it is not theirs to read. */
async function readableArticle(tenantId: string, slug: string) {
  if (!(await canReadKb(Boolean(await getPortalContact())))) return null;
  const data = await getPublishedArticle(tenantId, slug);
  if (!data) return null;
  return { id: data.article.id, locale: data.fallbackLocale ?? (await getT()).locale.code };
}

async function tooMany(): Promise<boolean> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return rateLimit(`kb-feedback:${ip}`, 40, 10 * 60_000) !== null;
}

export async function castVote(tenantId: string, slug: string, helpful: boolean): Promise<void> {
  if (await tooMany()) return;
  const article = await readableArticle(tenantId, slug);
  if (!article) return;
  let voter = await voterId();
  if (!voter) {
    voter = randomUUID();
    (await cookies()).set(VOTER_COOKIE, voter, {
      httpOnly: true,
      sameSite: "lax",
      secure: (await headers()).get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: 365 * 24 * 3600,
    });
  }
  const own = and(
    eq(kbFeedback.articleId, article.id),
    eq(kbFeedback.locale, article.locale),
    eq(kbFeedback.voter, voter),
  );
  const id = voter;
  await db.transaction(async (tx) => {
    // The article row first: it serialises two votes on the same article.
    await tx.select({ id: kbArticles.id }).from(kbArticles).where(eq(kbArticles.id, article.id)).for("update");
    const [previous] = await tx.select({ helpful: kbFeedback.helpful }).from(kbFeedback).where(own);
    if (previous?.helpful === helpful) return;
    if (previous) {
      // The note explained a 👎: it goes with it.
      await tx
        .update(kbFeedback)
        .set({ helpful, comment: null, updatedAt: new Date() })
        .where(own);
    } else {
      await tx
        .insert(kbFeedback)
        .values({ tenantId, articleId: article.id, locale: article.locale, voter: id, helpful });
    }
    const up = helpful ? 1 : previous ? -1 : 0;
    const down = helpful ? (previous ? -1 : 0) : 1;
    await tx
      .update(kbArticles)
      .set({
        votesUp: sql`greatest(0, ${kbArticles.votesUp} + ${up}::int)`,
        votesDown: sql`greatest(0, ${kbArticles.votesDown} + ${down}::int)`,
      })
      .where(eq(kbArticles.id, article.id));
  });
}

/** Adds the note to the reader's own 👎. Without one there is nothing to attach it to. */
export async function commentVote(tenantId: string, slug: string, comment: string): Promise<void> {
  const text = comment.trim().slice(0, COMMENT_MAX);
  const voter = await voterId();
  if (!text || !voter || (await tooMany())) return;
  const article = await readableArticle(tenantId, slug);
  if (!article) return;
  await db
    .update(kbFeedback)
    .set({ comment: text, updatedAt: new Date() })
    .where(
      and(
        eq(kbFeedback.articleId, article.id),
        eq(kbFeedback.locale, article.locale),
        eq(kbFeedback.voter, voter),
        eq(kbFeedback.helpful, false),
      ),
    );
}

export async function previousVote(articleId: string, locale: string): Promise<"up" | "down" | null> {
  const voter = await voterId();
  if (!voter) return null;
  const [row] = await db
    .select({ helpful: kbFeedback.helpful })
    .from(kbFeedback)
    .where(
      and(
        eq(kbFeedback.articleId, articleId),
        eq(kbFeedback.locale, locale),
        eq(kbFeedback.voter, voter),
      ),
    );
  return row ? (row.helpful ? "up" : "down") : null;
}

/** Everything the agents' feedback page shows, the least helpful articles first. */
export async function feedbackOverview(tenantId: string) {
  const [articles, counts, notes] = await Promise.all([
    db
      .select({
        id: kbArticles.id,
        title: kbArticles.title,
        up: kbArticles.votesUp,
        down: kbArticles.votesDown,
        views: kbArticles.viewCount,
      })
      .from(kbArticles)
      .where(and(eq(kbArticles.tenantId, tenantId), eq(kbArticles.status, "published"))),
    db
      .select({
        articleId: kbFeedback.articleId,
        locale: kbFeedback.locale,
        up: sql<number>`count(*) filter (where ${kbFeedback.helpful})::int`,
        down: sql<number>`count(*) filter (where not ${kbFeedback.helpful})::int`,
      })
      .from(kbFeedback)
      .where(eq(kbFeedback.tenantId, tenantId))
      .groupBy(kbFeedback.articleId, kbFeedback.locale),
    db
      .select({
        id: kbFeedback.id,
        articleId: kbFeedback.articleId,
        locale: kbFeedback.locale,
        comment: kbFeedback.comment,
        updatedAt: kbFeedback.updatedAt,
      })
      .from(kbFeedback)
      .where(and(eq(kbFeedback.tenantId, tenantId), isNotNull(kbFeedback.comment)))
      .orderBy(desc(kbFeedback.updatedAt))
      .limit(500),
  ]);
  return articles
    .filter((a) => a.up + a.down > 0)
    .sort((a, b) => b.down - a.down || a.up - b.up)
    .map((a) => {
      const languages = counts
        .filter((c) => c.articleId === a.id)
        .sort((x, y) => x.locale.localeCompare(y.locale));
      return {
        ...a,
        languages,
        // Votes cast before languages were recorded.
        earlier: {
          up: Math.max(0, a.up - languages.reduce((n, c) => n + c.up, 0)),
          down: Math.max(0, a.down - languages.reduce((n, c) => n + c.down, 0)),
        },
        notes: notes.filter((n) => n.articleId === a.id),
      };
    });
}
