-- Soverix: who found an article helpful, per language, and what was missing.
-- `voter` is a random number kept in a cookie: no account, address or IP is stored.
create table if not exists app.kb_feedback (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references app.tenants(id) on delete cascade,
  article_id uuid not null references app.kb_articles(id) on delete cascade,
  locale text not null,
  voter uuid not null,
  helpful boolean not null,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists kb_feedback_article_locale_voter
  on app.kb_feedback (article_id, locale, voter);
create index if not exists kb_feedback_tenant on app.kb_feedback (tenant_id, updated_at);
