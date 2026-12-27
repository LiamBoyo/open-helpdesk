-- Soverix: help centre translations.
--
-- Kept out of ./drizzle on purpose. Drizzle skips a migration whose timestamp is
-- older than the last one applied, so a fork migration in that journal could make a
-- later upstream migration be skipped without a word. Every file here is idempotent
-- and runs on each start (src/apply-soverix.ts).

create table if not exists app.kb_article_translations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references app.tenants(id) on delete cascade,
  article_id uuid not null references app.kb_articles(id) on delete cascade,
  locale text not null,
  -- What the portal shows. Null until the first publication.
  title text,
  body_html text,
  -- Work in progress. Null when nothing differs from the published version.
  draft_title text,
  draft_body_html text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists kb_article_translations_article_locale
  on app.kb_article_translations (article_id, locale);
create index if not exists kb_article_translations_tenant_locale
  on app.kb_article_translations (tenant_id, locale);

create table if not exists app.kb_category_translations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references app.tenants(id) on delete cascade,
  category_id uuid not null references app.kb_categories(id) on delete cascade,
  locale text not null,
  name text not null,
  description text,
  updated_at timestamptz not null default now()
);
create unique index if not exists kb_category_translations_category_locale
  on app.kb_category_translations (category_id, locale);
create index if not exists kb_category_translations_tenant_locale
  on app.kb_category_translations (tenant_id, locale);
