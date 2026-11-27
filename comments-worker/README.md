# comments-worker

Login-free comments for The Mountain Path. Cloudflare Worker + D1, free tier.

Paired with the Quartz plugin at `../plugins/open-comments`.

## Deploy (one-off)

Wrangler is a devDependency here, so use `npx wrangler` — no global install.

```bash
npm install
npx wrangler login
npx wrangler d1 create mountainpath-comments   # paste database_id into wrangler.toml
npx wrangler d1 execute mountainpath-comments --remote --file=./schema.sql
npx wrangler secret put IP_SALT                # paste: openssl rand -hex 32
npx wrangler deploy
```

`wrangler deploy` prints the worker URL. Put it in `quartz.config.yaml` under the
`./plugins/open-comments` entry as `apiUrl`, and set `enabled: true`.

## Email notifications (added 2026-10-09)

Mail goes out over Gmail SMTP as `SMTP_USER` (see `wrangler.toml`). No domain needed.

1. On the `SMTP_USER` Google account: turn on 2-Step Verification, then create an
   app password at <https://myaccount.google.com/apppasswords>.
2. Set the two secrets, then migrate and deploy, in this order:

```bash
npx wrangler secret put SMTP_PASS                              # paste the app password
openssl rand -hex 32 | npx wrangler secret put MOD_SECRET
npx wrangler d1 execute mountainpath-comments --remote --file=./migrations/0001_email.sql
npx wrangler deploy
```

Mail stays off until both secrets exist, so comments keep working throughout.

- **You** get an email per new comment, with Approve / Delete links.
- **Commenters** who leave an (optional) email get one when another comment on the
  same page is approved. Only addresses on approved comments are ever mailed; every
  mail has a one-click unsubscribe, which also deletes the stored address for that page.
- Links are HMAC-signed with `MOD_SECRET`. Opening one shows a confirm button; nothing
  changes until you press it, so mail-client link scanners can't approve anything.
- Send failures are logged, never block the comment: `npx wrangler tail`.

## Tests

```bash
npm test
```

26 tests: a stubbed D1, plus real SQLite (`node:sqlite`) loaded from `schema.sql` and a
fake SMTP server for the notification paths. No Cloudflare account or network needed.

## Moderation

Nothing appears on the site until you approve it — `approved` defaults to `0`.
Normally you approve from the notification email. The wrangler commands still work:

```bash
# See what's waiting
npx wrangler d1 execute mountainpath-comments --remote \
  --command "SELECT id, slug, author, body FROM comments WHERE approved = 0 ORDER BY created_at"

# Approve one
npx wrangler d1 execute mountainpath-comments --remote \
  --command "UPDATE comments SET approved = 1 WHERE id = 42"

# Bin the spam
npx wrangler d1 execute mountainpath-comments --remote \
  --command "DELETE FROM comments WHERE approved = 0 AND id IN (7, 8, 9)"
```

## What's in v1

- Moderation by default — nothing renders unapproved
- Honeypot field (`website`); tripping it returns success and stores nothing
- 5 comments per IP per hour, counted against a salted SHA-256 hash
- Raw IPs are never stored
- Length caps: name 60, body 4000
- CORS locked to `ALLOWED_ORIGINS` in `wrangler.toml`

## Not in v1

- Turnstile (add if bots get through the honeypot)
- Threading / replies (follow-up emails cover "someone answered")
- A moderation dashboard — approve from the email, or use `wrangler`

## When you move to a custom domain

Add the new origin to `ALLOWED_ORIGINS` in `wrangler.toml` and `wrangler deploy`.
Comments key off the Quartz page slug, not the URL, so existing threads survive
the move.
