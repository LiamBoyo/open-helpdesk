# Soverix fork of Open HelpDesk

Runs [help.soverix.chat](https://help.soverix.chat). Upstream: https://github.com/open-helpdesk/open-helpdesk

## What is different

- **Two fixed hosts**: customers on `PORTAL_HOST`, agents on `STAFF_HOST` (`apps/web/src/middleware.ts`).
- **Portal in several languages**: language switch, translated articles, categories and welcome text.
- **Category texts screen**: `/kb/translations` on the staff host.
- **Article feedback**: one vote per browser and language, with an optional note, at `/kb/feedback`.
- **Colours** follow the accent set in Settings > General, in the portal and in the agent workspace.
- **Mail links** point to the two hosts instead of `{slug}.BASE_DOMAIN`.

## Settings

| Variable | Example | |
| --- | --- | --- |
| `PORTAL_LOCALES` | `en,hu` | Portal languages. Unset: only the workspace's own |
| `SOURCE_CODE_URL` | `https://github.com/LiamBoyo/open-helpdesk/tree/soverix-helpdesk` | Footer link, asked for by the AGPL |
| `PORTAL_HOST`, `PORTAL_URL` | `help.soverix.chat`, `https://help.soverix.chat` | Customer side |
| `STAFF_HOST` | `staff.soverix.chat` | Agent side |

The `web` and `worker` services both need them.

A link can fix the language: `/articles/create-account?lang=hu`.

## Rules

- Never touch `ee/`: it is under a commercial licence.
- Own tables go to `packages/db/soverix/*.sql` (idempotent), not to `packages/db/drizzle`.
- Own texts go to `apps/web/src/i18n/soverix.ts`, not to the 25 dictionaries.
- Keep `SEED_DEMO=false`: `true` puts demo accounts with a public password into the live workspace.
- Never run `docker compose down -v`: it deletes the database and the attachments.
