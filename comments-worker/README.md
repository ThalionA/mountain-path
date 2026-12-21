# comments-worker

Login-free comments for The Mountain Path. Cloudflare Worker + D1, free tier.

Paired with the Quartz plugin at `../plugins/open-comments`.

## Production setup

The Worker at `https://mountainpath-comments.theoamvr.workers.dev` serves
`https://themountainpath.uk`. Comments are keyed by page slug, so the domain
change preserves conversations. The original D1 schema works as it stands.

1. In Cloudflare Email Service, onboard `themountainpath.uk` for Email Sending
   and verify the owner's inbox under Destination addresses. The [free plan](https://developers.cloudflare.com/email-service/platform/pricing/)
   permits sending to verified destinations.
2. Keep the existing `DB` binding and `IP_SALT` secret. For a new installation,
   create the D1 database, use its ID in `wrangler.toml`, apply `schema.sql`
   once and set a random `IP_SALT`. Never replace production secrets on routine deploys.
3. Set `MOD_SECRET` once with `openssl rand -hex 32 | npx wrangler secret put MOD_SECRET`.
   Changing it invalidates links in earlier moderation emails.
4. Set the verified inbox once with `npx wrangler secret put NOTIFY_TO`.
   The Worker uses this secret as its sole moderation recipient. Keep it out of
   Git and preserve it on subsequent deployments.
5. Run `npm ci`, `npm test`, then `npx wrangler deploy` from this directory
   with an authorised Wrangler session. The [send_email binding](https://developers.cloudflare.com/email-service/configuration/send-bindings/)
   named `NOTIFY` limits the sender to `comments@themountainpath.uk`.
   For a deployment that also pins the recipient at the binding level, set
   `destination_address` to the same verified inbox in a private copy of the
   configuration and deploy with `--config` pointing to that copy.
   Dashboard deployments must also keep the bindings, secrets and the two
   plain variables in `wrangler.toml`. For a single ES module, run
   `npx --no-install esbuild src/index.js --bundle --format=esm --external:cloudflare:sockets --outfile=/tmp/mountainpath-comments.mjs`.

Each new comment stays private pending approval. The owner gets an email from
`comments@themountainpath.uk` with signed Approve and Delete links. Each opens
a confirmation page and requires a button press. If delivery fails, the comment
remains in D1 and the Worker logs an error code. No commenter email address is
stored or mailed in this mode. Buttondown handles newsletter subscriptions separately.

### Optional legacy SMTP mode

To run a separate installation with thread notifications, omit `NOTIFY`, set
`SMTP_USER` and its `SMTP_PASS` app password, and keep `NOTIFY_TO`, `SITE_URL`
and `MOD_SECRET`. Only this mode needs the `email` column. For an older database
without it, apply `migrations/0001_email.sql` once before enabling SMTP.
Only approved commenters who provided an address receive follow-up messages,
which include a per-page unsubscribe link.

## Tests

```bash
npm test
```

Tests use a stubbed D1, in-memory SQLite with and without the optional email
column, a fake Email Sending binding and a fake SMTP server. They run offline.

Use an isolated local database and a separate test secret for delivery checks.
Set `MODERATION_TEST_MODE=true` in the test environment, especially when a
harness uses the production URL. Requests to any host other than the production
Worker also use this mode automatically. Test submissions still write to the
selected database and a remote binding can deliver a real email. That email
contains neither the submitted text nor action links. Moderation is disabled
in test mode. Keep the flag unset in production.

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
- Threading / replies
- A moderation dashboard — approve from the email, or use `wrangler`
