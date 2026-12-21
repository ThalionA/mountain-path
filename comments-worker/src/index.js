// Open comments API — Cloudflare Worker + D1.
// POST /api/comments  -> store a comment as unapproved, email the owner
// GET  /api/comments?slug=... -> list approved comments for a page
// GET  /api/moderate?a=approve|delete|unsub&id=..&s=sig -> confirm page
// POST /api/moderate?... -> do it (thread notifications only in legacy SMTP mode)
import { sendMail } from "./mail.js"

const MAX_AUTHOR = 60
const MAX_BODY = 4000
const MAX_EMAIL = 254
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
const RATE_LIMIT = 5 // comments per IP...
const RATE_WINDOW = 3600 // ...per hour

const enc = new TextEncoder()
const hex = (buf) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")

async function hashIp(ip, salt) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(salt + "|" + ip)))
}

function hmacKey(env) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(env.MOD_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )
}

// Never build signed links from a request hostname or forwarded headers.
const WORKER_ORIGIN = "https://mountainpath-comments.theoamvr.workers.dev"

async function actionUrl(env, a, id) {
  const sig = hex(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(`${a}:${id}`)))
  return `${WORKER_ORIGIN}/api/moderate?a=${a}&id=${id}&s=${sig}`
}

async function verify(env, a, id, sig) {
  const bytes = new Uint8Array(sig.match(/../g).map((h) => parseInt(h, 16)))
  return crypto.subtle.verify("HMAC", await hmacKey(env), bytes, enc.encode(`${a}:${id}`))
}

// The restricted binding takes precedence, even if an old SMTP secret still exists.
const smtpOn = (env) => Boolean(!env.NOTIFY && env.SMTP_USER && env.SMTP_PASS && env.MOD_SECRET)

function corsHeaders(env, req) {
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const origin = req.headers.get("Origin") || ""
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  }
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  })
}

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

function documentHtml(title, inner) {
  return (
    `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="color-scheme" content="light dark"><title>${esc(title)} · The Mountain Path</title>` +
    `<style>
      :root { color-scheme:light dark; --paper:#f8f4e8; --ink:#162d2b; --mark:#ab3e20; }
      @media(prefers-color-scheme:dark){ :root { --paper:#1d2926; --ink:#ebe5cf; --mark:#ff956e; } }
      body { color:var(--ink); background:var(--paper); font:18px/1.55 Georgia,serif;
        max-width:34rem; margin:clamp(1.5rem,8vh,5rem) auto; padding:0 1.3rem; overflow-wrap:anywhere; }
      header { font:600 15px system-ui,sans-serif; padding-bottom:1rem; border-bottom:1px solid; }
      h1 { font-size:clamp(2rem,6vw,2.7rem); font-weight:500; line-height:1.1; }
      blockquote { white-space:pre-wrap; border-left:2px solid var(--mark); margin:1.8rem 0; padding-left:1.2rem; }
      a { color:var(--mark); }
      button { cursor:pointer; border:0; padding:.8rem 1.5rem; background:var(--mark); color:var(--paper);
        font:600 16px system-ui,sans-serif; }
      button:focus-visible { outline:2px solid var(--ink); outline-offset:3px; }
    </style></head><body><header>The Mountain Path</header><main><h1>${esc(title)}</h1>${inner}</main></body></html>`
  )
}

function page(title, inner, status = 200) {
  return new Response(documentHtml(title, inner), {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  })
}

// An isolated D1 row number may also exist in production. Never sign actions for a preview.
const isTest = (env, url) =>
  url.origin !== WORKER_ORIGIN || [true, "true", "1", 1].includes(env.MODERATION_TEST_MODE)
const testNote = "Private tests cannot change published comments."
const articleUrl = (env, slug) => env.SITE_URL + "/" + slug.replace(/(^|\/)index$/, "$1")

async function ownerMessage(env, c, test) {
  if (test) {
    const subject = "Private test of comment alerts"
    const text = `The Mountain Path can send you comment alerts. ${testNote} No action is needed.`
    return { subject, text, html: documentHtml(subject, `<p>${text}</p>`) }
  }

  const approve = await actionUrl(env, "approve", c.id)
  const remove = await actionUrl(env, "delete", c.id)
  const subject = `New comment on ${c.slug} from ${c.author}`.replace(/[\r\n]+/g, " ").slice(0, 120)
  const intro = `${c.author}${c.email ? ` <${c.email}>` : ""} on ${articleUrl(env, c.slug)}:`
  const text = [intro, "", c.body, "", `Approve: ${approve}`, `Delete:  ${remove}`].join("\n")
  const html =
    `<p>${esc(intro)}</p><blockquote>${esc(c.body).replaceAll("\n", "<br>")}</blockquote>` +
    `<p><a href="${esc(approve)}">Approve</a> · <a href="${esc(remove)}">Delete</a></p>`
  return { subject, text, html }
}

async function notifyOwner(env, c, test) {
  const message = { to: env.NOTIFY_TO, ...(await ownerMessage(env, c, test)) }
  if (env.NOTIFY) return env.NOTIFY.send({ ...message, from: "comments@themountainpath.uk" })
  return sendMail(env, message)
}

// Everyone else on the page who left an email and whose own comment was approved.
// Approval gates it: an address typed into a spam comment never gets mail.
async function notifyThread(env, c) {
  const { results } = await env.DB.prepare(
    "SELECT MIN(id) AS id, email FROM comments WHERE slug = ? AND approved = 1 AND email IS NOT NULL AND id != ? GROUP BY email",
  )
    .bind(c.slug, c.id)
    .all()
  for (const r of results || []) {
    if (r.email === c.email) continue
    const unsub = await actionUrl(env, "unsub", r.id)
    await sendMail(env, {
      to: r.email,
      subject: `New comment on ${c.slug}`,
      text: [
        `${c.author} left a new comment on ${articleUrl(env, c.slug)}:`,
        "",
        c.body,
        "",
        "—",
        "You're getting this because you commented on that page and left your email.",
        `Unsubscribe: ${unsub}`,
      ].join("\n"),
      headers: { "List-Unsubscribe": `<${unsub}>` },
    }).catch((e) => console.error("notify", r.id, e))
  }
}

const ACTIONS = {
  approve: { ask: "Approve this comment?", button: "Approve" },
  delete: { ask: "Delete this comment?", button: "Delete" },
  unsub: { ask: "Stop emails about new comments on this page?", button: "Unsubscribe" },
}

async function moderate(req, env, ctx, url) {
  // Match only the exact format generated by actionUrl, before decoding the signature.
  const match = /^\?a=(approve|delete|unsub)&id=([1-9]\d{0,15})&s=([0-9a-f]{64})$/.exec(url.search)
  const [, a, rawId, sig] = match || []
  const id = Number(rawId)
  if (!match || !Number.isSafeInteger(id) || isTest(env, url) || !env.MOD_SECRET ||
      !(await verify(env, a, id, sig))) {
    return page(
      "This link is invalid or expired",
      `<p>No changes were made. ${testNote}</p><p>For a real comment, use the link in the latest notification for that comment.</p>`,
      403,
    )
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return page("Action unavailable", "<p>Open the link in your notification to confirm this action.</p>", 405)
  }

  // The original D1 table has no email column. Only SMTP uses that optional migration.
  const fields = smtpOn(env) || a === "unsub" ? "id, slug, author, body, email" : "id, slug, author, body"
  const c = await env.DB.prepare(`SELECT ${fields} FROM comments WHERE id = ?`)
    .bind(id)
    .first()
  if (!c) return page("Comment already removed", "<p>This comment is no longer available. No further action is needed.</p>", 410)

  // GET only shows a button: link scanners in mail clients follow GETs, never POSTs.
  if (req.method === "GET") {
    return page(
      ACTIONS[a].ask,
      `<p>${esc(articleUrl(env, c.slug))}</p>` +
        (a === "unsub" ? "" : `<blockquote><b>${esc(c.author)}</b><br>${esc(c.body)}</blockquote>`) +
        `<form method="post"><button>${ACTIONS[a].button}</button></form>`,
    )
  }

  if (a === "approve") {
    const { meta } = await env.DB.prepare(
      "UPDATE comments SET approved = 1 WHERE id = ? AND approved = 0",
    )
      .bind(id)
      .run()
    // changes = 0 on a second click, so the thread isn't emailed twice.
    if (meta.changes && smtpOn(env)) {
      ctx.waitUntil(notifyThread(env, c).catch((e) => console.error("thread", e)))
    }
    return page("Comment approved", `<p><a href="${esc(articleUrl(env, c.slug))}">View the comment on the site</a></p>`)
  }
  if (a === "delete") {
    await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id).run()
    return page("Comment deleted", "<p>The comment has been removed from the site.</p>")
  }
  await env.DB.prepare("UPDATE comments SET email = NULL WHERE slug = ? AND email = ?")
    .bind(c.slug, c.email)
    .run()
  return page("Unsubscribed", "<p>You won’t receive further emails about this page.</p>")
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url)
    const headers = corsHeaders(env, req)

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers })
    if (url.pathname === "/api/moderate") return moderate(req, env, ctx, url)
    if (url.pathname !== "/api/comments") return json({ error: "not found" }, 404, headers)

    if (req.method === "GET") {
      const slug = url.searchParams.get("slug")
      if (!slug) return json({ error: "slug required" }, 400, headers)
      const { results } = await env.DB.prepare(
        "SELECT id, author, body, created_at FROM comments WHERE slug = ? AND approved = 1 ORDER BY created_at ASC LIMIT 200",
      )
        .bind(slug)
        .all()
      return json({ comments: results || [] }, 200, headers)
    }

    if (req.method === "POST") {
      let payload
      try {
        payload = await req.json()
      } catch {
        return json({ error: "malformed request" }, 400, headers)
      }

      const slug = String(payload.slug || "").trim()
      const author = String(payload.author || "").trim()
      const body = String(payload.body || "").trim()
      const email = smtpOn(env) ? String(payload.email || "").trim().toLowerCase() : ""
      const honeypot = String(payload.website || "").trim()

      // Honeypot tripped: report success, store nothing. Bots get no signal.
      if (honeypot) return json({ ok: true, pending: true }, 201, headers)

      if (!slug || !author || !body) {
        return json({ error: "name and comment are required" }, 400, headers)
      }
      if (author.length > MAX_AUTHOR) return json({ error: "name too long" }, 400, headers)
      if (body.length > MAX_BODY) return json({ error: "comment too long" }, 400, headers)
      if (email && (email.length > MAX_EMAIL || !EMAIL_RE.test(email))) {
        return json({ error: "that email address doesn't look right" }, 400, headers)
      }

      const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0"
      const ipHash = await hashIp(ip, env.IP_SALT || "unsalted")
      const now = Math.floor(Date.now() / 1000)

      const { results } = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM comments WHERE ip_hash = ? AND created_at > ?",
      )
        .bind(ipHash, now - RATE_WINDOW)
        .all()
      if ((results && results[0] && results[0].n) >= RATE_LIMIT) {
        return json({ error: "too many comments — try again later" }, 429, headers)
      }

      const insert = email
        ? env.DB.prepare(
            "INSERT INTO comments (slug, author, body, ip_hash, created_at, email, approved) VALUES (?, ?, ?, ?, ?, ?, 0)",
          ).bind(slug, author, body, ipHash, now, email)
        : env.DB.prepare(
            "INSERT INTO comments (slug, author, body, ip_hash, created_at, approved) VALUES (?, ?, ?, ?, ?, 0)",
          ).bind(slug, author, body, ipHash, now)
      const { meta } = await insert.run()

      if (env.MOD_SECRET && env.NOTIFY_TO && (env.NOTIFY || smtpOn(env))) {
        const c = { id: meta.last_row_id, slug, author, body, email }
        ctx.waitUntil(notifyOwner(env, c, isTest(env, url)).catch((e) => console.error("owner", e.code || e.name)))
      }
      return json({ ok: true, pending: true }, 201, headers)
    }

    return json({ error: "method not allowed" }, 405, headers)
  },
}
